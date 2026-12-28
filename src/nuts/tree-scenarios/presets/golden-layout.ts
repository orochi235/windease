import type { Size } from '../../../layout-types.js';
import { type Preset, type PresetNode, styled, withReorder } from '../../preset.js';
import { idMint, type PresetNodeData } from './ids.js';

interface GoldenItemFields {
  /** v2: `'40%'` of the parent, or `'1fr'`-style weighted flex. */
  size?: string;
  /** v1 legacy: percentage of the parent row's width. */
  width?: number;
  /** v1 legacy: percentage of the parent column's height. */
  height?: number;
  id?: string;
  title?: string;
  componentType?: string;
  activeItemIndex?: number;
  minSize?: string;
}

type GoldenComponent = GoldenItemFields & { type: 'component' };

/** A Golden Layout v2 item, including v1 numeric sizes. Stacks contain component tabs. */
export type GoldenItem =
  | GoldenComponent
  | (GoldenItemFields & { type: 'stack'; content?: GoldenComponent[] })
  | (GoldenItemFields & { type: 'row' | 'column'; content?: GoldenItem[] });

export interface GoldenConfig {
  root: GoldenItem;
  dimensions?: {
    headerHeight?: number;
    defaultMinItemWidth?: string;
    defaultMinItemHeight?: string;
    minItemWidth?: number;
    minItemHeight?: number;
  };
}

function goldenShares(items: readonly GoldenItem[], axis: 'x' | 'y'): number[] {
  const specs = items.map((item) => {
    const size = item.size?.trim();
    const value = Number.parseFloat(size ?? '');
    if (Number.isFinite(value) && value >= 0) {
      if (size?.endsWith('%')) return { percent: value / 100 };
      if (size?.endsWith('fr')) return { flex: value };
    }
    const legacy = axis === 'x' ? item.width : item.height;
    return typeof legacy === 'number' && Number.isFinite(legacy) && legacy >= 0
      ? { percent: legacy / 100 }
      : { flex: 1 };
  });
  const percent = specs.reduce((total, spec) => total + (spec.percent ?? 0), 0);
  const flex = specs.reduce((total, spec) => total + (spec.flex ?? 0), 0);
  const remainder = percent > 1 ? 0.5 : percent === 1 ? 1 : 1 - percent;
  // A positive share keeps a stated zero out of the strip's implicit allocation.
  // When every weight is zero, the strip divides the viewport equally.
  return specs.map((spec) => {
    const share = spec.percent ?? (flex > 0 ? ((spec.flex ?? 0) / flex) * remainder : 0);
    return share || Number.EPSILON;
  });
}

function pixels(size: string | undefined): number | undefined {
  const raw = size?.trim();
  const value = Number.parseFloat(raw ?? '');
  return raw?.endsWith('px') && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/**
 * Translates a Golden Layout config into a preset. A bare component under a
 * row or column is wrapped in a one-tab stack, as Golden Layout itself does
 * on load, and a root that is not a row or column is placed in a row, whose
 * edges its tabs can split. Default and item minima constrain the split slots,
 * and a nested row or column needs room for the minima inside it. Percentages
 * and flex weights become `placement.share` on the parent split's axis. A stack shows a dropped tab, and
 * after the active tab closes shows the one before it, as Golden Layout does.
 * A stack whose last tab leaves is removed, a nested row or column left with
 * one child collapses into its parent and one left with none is removed, and no container takes pins, which Golden Layout has no notion of.
 */
export function fromGoldenLayout(
  config: GoldenConfig,
  meta: { id: string; source: string; stress: string; description: string; viewport: Size },
): Preset {
  const mint = idMint();
  const header = config.dimensions?.headerHeight ?? 20;
  const minW = pixels(config.dimensions?.defaultMinItemWidth) ?? config.dimensions?.minItemWidth ?? 10;
  const minH = pixels(config.dimensions?.defaultMinItemHeight) ?? config.dimensions?.minItemHeight ?? 10;
  const nodes: PresetNodeData = {};

  const leaf = (item: GoldenComponent): PresetNode => {
    const title = item.title ?? item.componentType ?? 'component';
    const id = mint(item.id ?? title);
    nodes[id] = { meta: { title, componentType: item.componentType ?? 'component' } };
    return { id, kind: 'panel', hints: { minSize: { w: minW, h: minH } } };
  };

  const stack = { headerSize: header, show: 'dropped', fallback: 'prev' };
  const tabbed = { w: minW, h: minH + header };
  const walk = (
    item: GoldenItem,
    parentAxis: 'x' | 'y' | undefined,
    share?: number,
  ): PresetNode => {
    const placement =
      share !== undefined && share > 0
        ? { share: parentAxis === 'x' ? { w: share } : { h: share } }
        : undefined;
    const slot = (node: PresetNode, content: Size): PresetNode => {
      const min = pixels(item.minSize) ?? 0;
      return {
        ...node,
        hints: {
          minSize: {
            w: Math.max(content.w, parentAxis === 'x' ? min : 0),
            h: Math.max(content.h, parentAxis === 'y' ? min : 0),
          },
        },
        ...(placement ? { placement } : {}),
      };
    };

    if (item.type === 'component') {
      const panel = leaf(item);
      return slot(
        {
          id: mint(`stack-${panel.id}`),
          kind: 'group',
          strategy: 'stack',
          allowsPinning: false,
          autoPrune: true,
          config: { ...stack, activeId: panel.id },
          children: [panel],
        },
        tabbed,
      );
    }

    if (item.type === 'stack') {
      const tabs = (item.content ?? []).map((tab) => {
        if (tab.type !== 'component') {
          throw new Error(
            `fromGoldenLayout: stack ${item.id ?? item.title ?? '(unnamed)'} can only contain components`,
          );
        }
        return leaf(tab);
      });
      const active = tabs[item.activeItemIndex ?? 0] ?? tabs[0];
      return slot(
        {
          id: mint(item.id ?? `stack-${tabs[0]?.id ?? 'empty'}`),
          kind: 'group',
          strategy: 'stack',
          allowsPinning: false,
          autoPrune: true,
          config: active ? { ...stack, activeId: active.id } : stack,
          children: tabs,
        },
        tabbed,
      );
    }

    const content = item.content ?? [];
    const axis = item.type === 'row' ? 'x' : 'y';
    const shares = goldenShares(content, axis);
    const id = mint(item.id ?? `${item.type}`);
    const children = content.map((c, index) => walk(c, axis, shares[index]));
    const minima = (key: 'w' | 'h') => children.map((child) => child.hints?.minSize?.[key] ?? 0);
    const along = (key: 'w' | 'h') => minima(key).reduce((sum, min) => sum + min, 0);
    const across = (key: 'w' | 'h') => Math.max(0, ...minima(key));
    const inner =
      axis === 'x' ? { w: along('w'), h: across('h') } : { w: across('w'), h: along('h') };
    const node: PresetNode = {
      id,
      kind: parentAxis ? 'group' : 'zone',
      strategy: 'strip',
      // A tab dropped on a stack's top or bottom edge, in a row, splits that
      // stack's slot; in a column, its left or right edge does. The tab lands
      // in a one-tab stack of its own.
      config: {
        axis,
        fill: true,
        drop: {
          split: true,
          wrap: { strategyId: 'stack', config: stack, autoPrune: true, allowsPinning: false },
        },
      },
      // Golden Layout replaces a row or column left with one child by that child.
      ...(parentAxis ? { autoUnsplit: true, autoPrune: true } : {}),
      allowsPinning: false,
      children,
    };
    return slot(node, { w: Math.max(minW, inner.w), h: Math.max(minH, inner.h) });
  };

  const { root } = config;
  const split = root.type === 'row' || root.type === 'column';
  const { placement: _placement, ...mechanics } = walk(
    split ? root : { type: 'row', content: [root] },
    undefined,
  );
  return { ...meta, mechanics, data: { nodes } };
}

/** An IDE-shaped Golden Layout v2 config, the shape its "saveLayout" round-trips. */
export const GOLDEN_IDE_CONFIG: GoldenConfig = {
  dimensions: { headerHeight: 24, minItemWidth: 80, minItemHeight: 60 },
  root: {
    type: 'row',
    content: [
      {
        type: 'column',
        size: '22%',
        content: [
          {
            type: 'stack',
            size: '60%',
            activeItemIndex: 1,
            content: [
              { type: 'component', componentType: 'fileTree', title: 'Files' },
              { type: 'component', componentType: 'outline', title: 'Outline' },
            ],
          },
          { type: 'component', componentType: 'search', title: 'Search', size: '40%' },
        ],
      },
      {
        type: 'column',
        size: '56%',
        content: [
          {
            type: 'stack',
            size: '70%',
            content: [
              { type: 'component', componentType: 'editor', title: 'main.ts' },
              { type: 'component', componentType: 'editor', title: 'store.ts' },
              { type: 'component', componentType: 'editor', title: 'main.ts' },
            ],
          },
          {
            type: 'row',
            size: '30%',
            content: [
              { type: 'component', componentType: 'terminal', title: 'Terminal', size: '50%' },
              {
                type: 'stack',
                size: '50%',
                content: [
                  { type: 'component', componentType: 'problems', title: 'Problems' },
                  { type: 'component', componentType: 'output', title: 'Output' },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'stack',
        size: '22%',
        content: [
          { type: 'component', componentType: 'chat', title: 'Chat' },
          { type: 'component', componentType: 'preview', title: 'Preview' },
        ],
      },
    ],
  },
};

const GOLDEN_CSS = `
.xt-zone, .xt-split { border: 0; background: #000; }
.xt-stack { border: 0; background: #222; }
.xt-tabs { gap: 2px; background: #000; border-bottom: 0; }
.xt-tab { background: #111; color: #999; font: 12px/20px Arial, sans-serif; }
.xt-tab[aria-selected='true'] { background: #222; color: #ddd; }
.xt-tab[aria-selected='true']::after { content: ' ×'; color: #999; }
.xt-pane { border: 0; background: #222; color: #ddd; }
.xt-pane__title { border-bottom: 1px solid #333; font: 12px Arial, sans-serif; }
`;

export const GOLDEN_PRESET = withReorder(
  styled(
    fromGoldenLayout(GOLDEN_IDE_CONFIG, {
      id: 'golden-layout-ide',
      source: 'Golden Layout 2.x LayoutConfig (row/column/stack, size percentages), 1600x900',
      stress: 'percent sizes as shares at every level, bare components wrapped in one-tab stacks',
      description:
        'Golden Layout is a JavaScript library that gives web apps IDE-style docking: panels arranged in rows and columns and grouped into tabbed stacks. This app has file and outline tabs above a search panel on the left, editor tabs above a terminal and a problems/output stack in the middle, and chat and preview tabs on the right. Users drag a tab into another stack, or to the edge of one to split it, and drag the dividers to resize; the app saves the arrangement to restore later.',
      viewport: { w: 1600, h: 900 },
    }),
    GOLDEN_CSS,
  ),
  'handle',
);

/** The same IDE saved by Golden Layout 1.x, which spelled shares `width`/`height`. */
export const GOLDEN_V1_CONFIG: GoldenConfig = {
  root: {
    type: 'row',
    content: [
      { type: 'component', componentType: 'tree', title: 'Tree', width: 30 },
      {
        type: 'column',
        width: 70,
        content: [
          { type: 'component', componentType: 'editor', title: 'Editor', height: 75 },
          { type: 'component', componentType: 'console', title: 'Console', height: 25 },
        ],
      },
    ],
  },
};

export const GOLDEN_V1_PRESET = withReorder(
  styled(
    fromGoldenLayout(GOLDEN_V1_CONFIG, {
      id: 'golden-layout-v1',
      source: 'Golden Layout 1.5 config (numeric width/height percentages), 1280x720',
      stress: 'legacy percentage keys and a column nested in a row',
      description:
        "A simpler app built on Golden Layout 1.x: a file tree on the left, and an editor above a console on the right. Golden Layout 1.x saved each panel's share of its row or column as a width or height percentage, and apps built on it still have saved layouts in that older format.",
      viewport: { w: 1280, h: 720 },
    }),
    GOLDEN_CSS,
  ),
  'handle',
);
