import type { Size } from '../../../layout-types.js';
import { type Preset, type PresetNode, styled, withReorder } from '../../preset.js';
import { idMint, type PresetNodeData } from './ids.js';

/** Dockview's `SerializedGridObject`: a branch holds children, a leaf holds one tab group. */
export type DockviewGridNode =
  | { type: 'branch'; data: DockviewGridNode[]; size?: number }
  | {
      type: 'leaf';
      data: { views: string[]; activeView?: string; id: string };
      size?: number;
      visible?: boolean;
    };

/** Dockview's `SerializedDockview` (`api.toJSON()`), trimmed to what layout reads. */
export interface DockviewLayout {
  grid: {
    root: DockviewGridNode;
    width: number;
    height: number;
    orientation: 'HORIZONTAL' | 'VERTICAL';
  };
  panels: Record<string, { id: string; contentComponent: string; title?: string }>;
  activeGroup?: string;
  /** Groups floated over the grid, and groups in windows of their own. `fromDockview` refuses both. */
  floatingGroups?: readonly unknown[];
  popoutGroups?: readonly unknown[];
}

/** Dockview's default tab strip height. */
export const DOCKVIEW_TAB_HEIGHT = 35;

const isHidden = (node: DockviewGridNode) => node.type === 'leaf' && node.visible === false;

function childShares(
  children: readonly DockviewGridNode[],
  extent: number,
): (number | undefined)[] {
  let known = 0;
  let missing = 0;
  let visible = 0;
  const sizes = children.map((child) => {
    const { size } = child;
    const saved = size !== undefined && Number.isFinite(size) && size >= 0 ? size : undefined;
    if (!isHidden(child)) {
      visible++;
      if (saved === undefined) missing++;
      else known += saved;
    }
    return saved;
  });
  const fallback = missing > 0 ? Math.max(0, extent - known) / missing : 0;
  const total = known + fallback * missing;
  return sizes.map((size, i) => {
    // A hidden group's cached size is useful when shown, but consumes none of the saved extent.
    if (isHidden(children[i]!)) return size !== undefined && total > 0 ? size / total : undefined;
    return total > 0 ? (size ?? fallback) / total : 1 / visible;
  });
}

/**
 * Translates `api.toJSON()` output into a preset. Branch orientation alternates
 * by depth from `grid.orientation`. A child's `size` is pixels on its parent's
 * axis at the saved `width`/`height`, but Dockview lays its grid out
 * proportionally, so each size becomes a `placement.share`. Children with
 * missing sizes divide the remaining extent of their saved parent. A grid that
 * is one group is placed in a branch, whose edges its tabs can split. Throws on
 * a save with floating or popout groups, which a preset does not model. A
 * group shows a dropped tab, and after the active tab closes the most recently
 * used one.
 */
export function fromDockview(
  layout: DockviewLayout,
  meta: { id: string; source: string; stress: string; description: string },
): Preset {
  const flip = (o: 'HORIZONTAL' | 'VERTICAL') => (o === 'HORIZONTAL' ? 'VERTICAL' : 'HORIZONTAL');
  for (const key of ['floatingGroups', 'popoutGroups'] as const) {
    const count = layout[key]?.length ?? 0;
    if (count > 0) throw new Error(`fromDockview: ${key} is unsupported (${count} saved)`);
  }
  const stack = { headerSize: DOCKVIEW_TAB_HEIGHT, show: 'dropped', fallback: 'recent' };
  const nodes: PresetNodeData = Object.create(null);
  // Dockview gives panels and groups distinct namespaces. Only generated
  // container ids need suffixes, so saved panel references stay intact.
  const viewIds = new Set<string>();
  const collectViews = (node: DockviewGridNode): void => {
    if (node.type === 'leaf') for (const id of node.data.views) viewIds.add(id);
    else node.data.forEach(collectViews);
  };
  collectViews(layout.grid.root);
  const mint = idMint(viewIds, (id) => id);
  let initialFocus: string | undefined;
  const walk = (
    node: DockviewGridNode,
    orientation: 'HORIZONTAL' | 'VERTICAL',
    box: Size,
    path: string,
    fraction?: number,
  ): PresetNode => {
    // A child's orientation is its parent's flipped, so a VERTICAL child sits in a row.
    // The strip treats zero as unsized. Keep the actual zero for the saved child extent.
    const share = fraction === 0 ? Number.EPSILON : fraction;
    const placement =
      share === undefined
        ? undefined
        : { share: orientation === 'VERTICAL' ? { w: share } : { h: share } };
    if (node.type === 'leaf') {
      const views = node.data.views.map((v) => {
        const source = Object.hasOwn(layout.panels, v) ? layout.panels[v] : undefined;
        nodes[v] = {
          meta: {
            title: source?.title ?? v,
            ...(source ? { contentComponent: source.contentComponent } : {}),
          },
        };
        return { id: v, kind: 'panel' };
      });
      const hidden = isHidden(node);
      if (!hidden && node.data.id === layout.activeGroup) {
        initialFocus = views.find((view) => view.id === node.data.activeView)?.id ?? views[0]?.id;
      }
      const out: PresetNode = {
        id: mint(`group-${node.data.id}`),
        kind: 'group',
        strategy: 'stack',
        ...(hidden ? { hidden } : {}),
        autoPrune: true,
        config: {
          ...stack,
          ...(node.data.activeView ? { activeId: node.data.activeView } : {}),
        },
        children: views,
      };
      return placement ? { ...out, placement } : out;
    }
    const axis = orientation === 'HORIZONTAL' ? 'w' : 'h';
    const shares = childShares(node.data, box[axis]);
    const out: PresetNode = {
      id: mint(`branch-${path}`),
      kind: fraction === undefined ? 'zone' : 'group',
      strategy: 'strip',
      ...(fraction !== undefined ? { autoPrune: true } : {}),
      // A tab dropped on a group's edge splits it into a group of its own, as in Golden Layout.
      config: {
        axis: orientation === 'HORIZONTAL' ? 'x' : 'y',
        fill: true,
        drop: {
          split: true,
          wrapInsert: true,
          wrap: {
            strategyId: 'stack',
            config: stack,
            autoPrune: true,
          },
        },
      },
      children: node.data.map((child, i) => {
        const share = shares[i];
        return walk(
          child,
          flip(orientation),
          { ...box, [axis]: box[axis] * (share ?? 0) },
          `${path}.${i}`,
          share,
        );
      }),
    };
    return placement ? { ...out, placement } : out;
  };
  const viewport = { w: layout.grid.width, h: layout.grid.height };
  const { root } = layout.grid;
  const branch: DockviewGridNode = root.type === 'branch' ? root : { type: 'branch', data: [root] };
  const { placement: _placement, ...mechanics } = walk(
    branch,
    layout.grid.orientation,
    viewport,
    '0',
  );
  return {
    ...meta,
    viewport,
    mechanics,
    data: { nodes, ...(initialFocus !== undefined ? { initialFocus } : {}) },
  };
}

export const DOCKVIEW_LAYOUT: DockviewLayout = {
  grid: {
    orientation: 'HORIZONTAL',
    width: 1600,
    height: 1000,
    root: {
      type: 'branch',
      data: [
        { type: 'leaf', size: 280, data: { id: '1', views: ['explorer'], activeView: 'explorer' } },
        {
          type: 'branch',
          size: 1000,
          data: [
            {
              type: 'leaf',
              size: 700,
              data: { id: '2', views: ['main.tsx', 'util.ts'], activeView: 'util.ts' },
            },
            {
              type: 'branch',
              size: 300,
              data: [
                { type: 'leaf', size: 600, data: { id: '3', views: ['terminal'] } },
                { type: 'leaf', size: 400, data: { id: '4', views: ['debug', 'ports'] } },
              ],
            },
          ],
        },
        { type: 'leaf', size: 320, data: { id: '5', views: ['outline', 'timeline'] } },
      ],
    },
  },
  panels: {
    explorer: { id: 'explorer', contentComponent: 'explorer', title: 'Explorer' },
    'main.tsx': { id: 'main.tsx', contentComponent: 'editor', title: 'main.tsx' },
    'util.ts': { id: 'util.ts', contentComponent: 'editor', title: 'util.ts' },
    terminal: { id: 'terminal', contentComponent: 'terminal', title: 'Terminal' },
    debug: { id: 'debug', contentComponent: 'debug', title: 'Debug Console' },
    ports: { id: 'ports', contentComponent: 'ports', title: 'Ports' },
    outline: { id: 'outline', contentComponent: 'outline', title: 'Outline' },
    timeline: { id: 'timeline', contentComponent: 'timeline', title: 'Timeline' },
  },
  activeGroup: '2',
};

const DOCKVIEW_CSS = `
.xt-zone, .xt-split { border: 0; background: #444; }
.xt-stack { border: 0; background: #1e1e1e; }
.xt-tabs { height: 35px; background: #252526; border-bottom: 0; }
.xt-tab {
  height: 35px;
  padding: 0 12px;
  background: #2d2d2d;
  color: #969696;
  font: 13px/35px 'Segoe UI', system-ui, sans-serif;
}
.xt-tab[aria-selected='true'] { background: #1e1e1e; color: #fff; }
.xt-pane { border: 0; background: #1e1e1e; color: #ccc; }
.xt-pane__title { border-bottom: 1px solid #2d2d2d; font-weight: normal; }
`;

export const DOCKVIEW_PRESET = withReorder(
  styled(
    fromDockview(DOCKVIEW_LAYOUT, {
      id: 'dockview-vscode',
      source: 'Dockview 4.x api.toJSON() of a VS Code-shaped workbench, 1600x1000',
      stress:
        'alternating branch orientation with pixel sizes rescaled as shares of the parent axis',
      description:
        "Dockview is a JavaScript docking library for web apps; this layout imitates VS Code, with an Explorer on the left, editor tabs in the middle above a terminal and a debug console, and outline and timeline tabs on the right. Each area is a group of tabs: users drag tabs between groups, or to a group's edge to split it, and drag the borders between groups to resize them. The library saves the whole layout, with each area's size in pixels, and scales those sizes in proportion when it restores them into a different-sized window.",
    }),
    DOCKVIEW_CSS,
  ),
  'handle',
);
