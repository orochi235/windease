import type { Size } from '../../../layout-types.js';
import { type Preset, type PresetNode, styled, withReorder } from '../../preset.js';
import { idMint, type PresetNodeData } from './ids.js';

/**
 * One node of i3's `append_layout` JSON (the shape `i3-save-tree` emits), as
 * documented at https://i3wm.org/docs/layout-saving.html. Containers carry
 * `layout` and `nodes`; leaves carry `swallows` and usually `name`.
 */
export interface I3Node {
  type?: 'con' | 'floating_con' | 'workspace';
  layout?: 'splith' | 'splitv' | 'tabbed' | 'stacked';
  /** Share of the parent's split axis, up to 1. Zero means unset. As in i3's
   * `con_fix_percent`, each unset share in
   * child order takes the running total, including earlier omissions, divided by the number
   * of stated shares. If no sibling states a share, the split is equal.
   */
  percent?: number;
  name?: string;
  swallows?: { class?: string; instance?: string; title?: string }[];
  nodes?: I3Node[];
  /** Floating windows, which `i3-msg -t get_tree` keeps apart from `nodes`. */
  floating_nodes?: I3Node[];
}

/** i3's title bar at its default 10px font, which a tabbed or stacked container reserves per row. */
export const I3_TITLE_BAR = 20;

const statedPercent = ({ percent }: I3Node) =>
  typeof percent === 'number' && percent > 0 ? percent : undefined;

/** Complete the split as i3's `con_fix_percent` does and return fractions of the whole. */
function percents(children: readonly I3Node[]): number[] {
  const stated = children.flatMap((child) => statedPercent(child) ?? []);
  if (stated.length === 0) return children.map(() => 1 / children.length);
  let total = stated.reduce((sum, percent) => sum + percent, 0);
  const shares = children.map((child) => {
    const percent = statedPercent(child);
    if (percent !== undefined) return percent;
    // i3 counts each share it hands out toward the next one.
    const filled = total / stated.length;
    total += filled;
    return filled;
  });
  for (let i = 0; i < shares.length; i++) shares[i] = shares[i]! / total;
  return shares;
}

/** A display label from the most useful saved window matcher. */
function swallowLabel(swallows: NonNullable<I3Node['swallows']>): string | undefined {
  for (const field of ['class', 'title', 'instance'] as const) {
    for (const matcher of swallows) {
      const pattern = matcher[field];
      if (!pattern) continue;
      // A trailing anchor is unescaped when preceded by an even number of backslashes.
      const label = pattern
        .replace(/^\^/, '')
        .replace(/(^|[^\\])((?:\\\\)*)\$$/, '$1$2')
        .replace(/\\([!-/:-@[-`{-~])/g, '$1');
      if (label) return label;
    }
  }
  return undefined;
}

/**
 * Translates an i3 tiled layout into a preset. Floating windows are rejected,
 * and a window saved on its own is placed in a split that fills the output.
 * The completed, normalized `percent` becomes `placement.share`
 * on the parent split's axis, a fraction i3 keeps when the output resizes. A
 * moved window carries it into its new parent; in a split on the other axis it
 * reads as no share, as i3 resets it.
 */
export function fromI3Layout(
  root: I3Node,
  meta: { id: string; source: string; stress: string; description: string; viewport: Size },
): Preset {
  const mint = idMint();
  const nodes: PresetNodeData = {};
  // i3 leaves `layout` off a saved window, so a node naming one is a container even when empty.
  const isWindow = (node: I3Node) =>
    node.type !== 'workspace' &&
    !node.nodes?.length &&
    (node.layout === undefined || Boolean(node.swallows?.length));
  const walk = (
    node: I3Node,
    parent: I3Node | undefined,
    path: string,
    percent?: number,
  ): PresetNode => {
    const floating = node.type === 'floating_con' ? node : node.floating_nodes?.[0];
    if (floating) {
      const name = floating.name ?? floating.nodes?.[0]?.name ?? path;
      throw new Error(`fromI3Layout: floating container ${name} is unsupported`);
    }
    const parentLayout = parent && (parent.layout ?? 'splith');
    const placement =
      (parentLayout === 'splith' || parentLayout === 'splitv') && percent !== undefined
        ? { share: parentLayout === 'splith' ? { w: percent } : { h: percent } }
        : undefined;
    if (isWindow(node)) {
      const title = node.name ?? (node.swallows && swallowLabel(node.swallows)) ?? path;
      const id = mint(title);
      nodes[id] = { meta: { title } };
      return { id, kind: 'panel', ...(placement ? { placement } : {}) };
    }
    const layout = node.layout ?? 'splith';
    const id = mint(`${layout}-${path}`);
    const kind = parent ? 'group' : 'zone';
    const pruning = parent ? { autoPrune: true } : {};
    const shares = percents(node.nodes ?? []);
    const children = (node.nodes ?? []).map((child, i) =>
      walk(child, node, `${path}.${i}`, shares[i]),
    );
    nodes[id] = { meta: { title: `${layout} ${path}`, i3Layout: layout } };
    if (layout === 'splith' || layout === 'splitv') {
      return {
        id,
        kind,
        ...pruning,
        children,
        ...(placement ? { placement } : {}),
        strategy: 'strip',
        config: { axis: layout === 'splith' ? 'x' : 'y', fill: true },
      };
    }
    // i3 focuses new arrivals and returns to the most recently selected surviving tab.
    const selection = { show: 'dropped', fallback: 'recent' };
    const config =
      layout === 'tabbed'
        ? { headerSize: I3_TITLE_BAR, ...selection }
        : { tabs: 'stacked', tabSize: I3_TITLE_BAR, ...selection };
    return {
      id,
      kind,
      ...pruning,
      children,
      ...(placement ? { placement } : {}),
      strategy: 'stack',
      config,
    };
  };
  const { placement: _placement, ...mechanics } = walk(
    isWindow(root) ? { nodes: [root] } : root,
    undefined,
    '0',
  );
  return { ...meta, mechanics, data: { nodes } };
}

/**
 * A sway/i3 workspace nested seven containers deep: monitoring on the left,
 * an editor column whose top half tabs a browser against a devtools split,
 * chat tabbed on the right. Adapted from the tree `i3-save-tree` writes for a
 * typical developer workspace.
 */
export const I3_DEV_WORKSPACE: I3Node = {
  type: 'con',
  layout: 'splith',
  nodes: [
    {
      layout: 'splitv',
      percent: 0.25,
      nodes: [
        { name: 'htop', percent: 0.4, swallows: [{ class: '^Alacritty$', title: '^htop' }] },
        {
          layout: 'stacked',
          percent: 0.6,
          nodes: [
            { name: 'irssi', swallows: [{ class: '^Alacritty$' }] },
            { name: 'weechat', swallows: [{ class: '^Alacritty$' }] },
            { name: 'neomutt', swallows: [{ class: '^Alacritty$' }] },
          ],
        },
      ],
    },
    {
      layout: 'splitv',
      percent: 0.5,
      nodes: [
        {
          layout: 'splith',
          percent: 0.7,
          nodes: [
            {
              layout: 'tabbed',
              percent: 0.6,
              nodes: [
                { name: 'Firefox', swallows: [{ class: '^firefox$' }] },
                {
                  layout: 'splitv',
                  nodes: [
                    { name: 'DevTools', percent: 0.5 },
                    {
                      layout: 'splith',
                      percent: 0.5,
                      nodes: [
                        { name: 'Console', percent: 0.3 },
                        { name: 'Network', percent: 0.7 },
                      ],
                    },
                  ],
                },
              ],
            },
            { name: 'nvim', percent: 0.4, swallows: [{ class: '^Alacritty$', title: 'nvim' }] },
          ],
        },
        { name: 'shell', percent: 0.3, swallows: [{ class: '^Alacritty$' }] },
      ],
    },
    {
      layout: 'tabbed',
      percent: 0.25,
      nodes: [
        { name: 'Slack', swallows: [{ class: '^Slack$' }] },
        { name: 'Spotify', swallows: [{ class: '^Spotify$' }] },
      ],
    },
  ],
};

const I3_CSS = `
& { background: #000; }
.xt-zone, .xt-split, .xt-stack { border: 0; background: #000; }
.xt-tabs { background: #222; border-bottom: 0; }
.xt-tabs:not(.xt-tabs--stacked) .xt-tab { flex: 1 1 0; }
.xt-tab {
  border: 1px solid #333;
  background: #222;
  color: #888;
  font: 11px/18px 'DejaVu Sans Mono', monospace;
  text-align: center;
}
.xt-tab[aria-selected='true'] { background: #5f676a; color: #fff; }
.xt-pane { border: 1px solid #333; background: #000; color: #ccc; }
.xt-pane__title { padding: 2px 6px; border-bottom: 0; background: #222; color: #888; font: 11px 'DejaVu Sans Mono', monospace; }
.xt-pane[data-focused] { border-color: #4c7899; }
.xt-pane[data-focused] .xt-pane__title { background: #285577; color: #fff; }
`;

const devWorkspace = fromI3Layout(I3_DEV_WORKSPACE, {
  id: 'i3-dev-workspace',
  source: 'i3 4.x / sway append_layout JSON (i3-save-tree), 1920x1080 workspace',
  stress: 'seven levels of splith/splitv/tabbed/stacked with percent shares as placement.share',
  description:
    'i3 and its Wayland counterpart sway are tiling window managers: windows never overlap but divide the screen between them, split side by side or one above the other, and any split can instead hold its windows as tabs or as a stack of title bars. This workspace has monitoring terminals on the left, an editor column with a browser tabbed against a devtools split, and chat apps tabbed on the right. Users resize a split by dragging its border or from the keyboard, and i3-save-tree saves the arrangement as JSON to restore later.',
  viewport: { w: 1920, h: 1080 },
});

export const I3_PRESET = withReorder(
  styled({ ...devWorkspace, data: { ...devWorkspace.data, initialFocus: 'nvim' } }, I3_CSS),
  'handle',
);
