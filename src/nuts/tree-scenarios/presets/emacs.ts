import { trace } from '../../../trace.js';
import type { LayoutPlacement, Size } from '../../../layout-types.js';
import { type Preset, type PresetNode, styled, titles, withReorder } from '../../preset.js';
import { idMint, type PresetNodeData } from './ids.js';

/** One side window, as `display-buffer-in-side-window` takes it in `display-buffer-alist`. */
export interface EmacsSideWindow {
  buffer: string;
  slot: number;
  /** Frame fraction for `window-width` (left/right) or `window-height` (top/bottom).
   * Windows on a side share one extent, set by the lowest slot that states a fraction.
   */
  fraction?: number;
}

const EMACS_SIDE_WINDOWS =
  'GNU Emacs can reserve side windows along the edges of its frame for helper buffers, such as a file tree on the left and a compilation log and shell at the bottom, while ordinary editing windows fill the middle. Each side window keeps a numbered slot along its edge, and ordinary window commands like C-x 1 (delete other windows) leave side windows alone.';

/**
 * An Emacs frame with side windows. `window-sides-vertical` nil (the default)
 * lets top and bottom sides span the frame, so left and right sit between
 * them. Each `slot` holds its last displayed buffer. Slots are ordered and
 * pinned so deleting a neighbor does not reorder them. `main` goes between the
 * left and right sides whatever place, pin or width it was saved with.
 *
 * Each side shares one extent, set by its lowest slot that states a fraction.
 * The main area takes what the sides leave, so closing one side leaves the
 * other at its fraction. Two sides that leave it less than their mean fraction
 * (0.4 and 0.4) need its share written down, as a drag of a side's seam also
 * does, and closing a side then rescales the one that stays.
 */
export function emacsFrame(input: {
  id: string;
  /** Defaults to a description of Emacs side windows in general. */
  description?: string;
  viewport: Size;
  left?: EmacsSideWindow[];
  right?: EmacsSideWindow[];
  top?: EmacsSideWindow[];
  bottom?: EmacsSideWindow[];
  /** The ordinary windows in the middle of the frame. */
  main: PresetNode;
  /** Buffer names shown in `main`'s windows, by window id. */
  mainTitles?: Record<string, string>;
}): Preset {
  const { viewport } = input;
  const nodes: PresetNodeData = titles(input.mainTitles ?? {});
  const mainIds = new Set<string>();
  const collectMain = (node: PresetNode): void => {
    mainIds.add(node.id);
    node.children?.forEach(collectMain);
  };
  collectMain(input.main);
  const mint = idMint(mainIds);
  const rootId = mint('frame');
  const middleId = mint('frame-middle');
  const side = (
    name: string,
    windows: EmacsSideWindow[] | undefined,
    axis: 'x' | 'y',
  ): { node: PresetNode; fraction: number } | undefined => {
    if (!windows || windows.length === 0) return undefined;
    const bySlot = new Map<number, EmacsSideWindow>();
    for (const window of windows)
      bySlot.set(window.slot, { ...bySlot.get(window.slot), ...window });
    const sorted = [...bySlot.values()].sort((a, b) => a.slot - b.slot);
    const fraction = sorted.find((w) => w.fraction !== undefined)?.fraction ?? 0.2;
    for (const window of sorted) {
      if (window.fraction !== undefined && window.fraction !== fraction)
        trace('layout', `emacsFrame: ${name} uses fraction ${fraction}, ignoring ${window.fraction} at slot ${window.slot}`);
    }
    const id = mint(`side-${name}`);
    nodes[id] = { meta: { title: `${name} side`, windowSide: name } };
    const children = sorted.map((w, i) => {
      const id = mint(w.buffer);
      nodes[id] = { meta: { title: w.buffer, windowSlot: w.slot } };
      return { id, kind: 'panel', placement: { pinned: i } };
    });
    return {
      node: {
        id,
        kind: 'group',
        strategy: 'strip',
        config: { axis, fill: true },
        autoPrune: true,
        // The horizontal sides occupy the middle row. The vertical sides
        // occupy the full frame column.
        placement: { share: axis === 'y' ? { w: fraction } : { h: fraction } },
        children,
      },
      fraction,
    };
  };
  const left = side('left', input.left, 'y');
  const right = side('right', input.right, 'y');
  const top = side('top', input.top, 'x');
  const bottom = side('bottom', input.bottom, 'x');
  const sideBudget = (first: string, a: number, second: string, b: number): number => {
    const taken = a + b;
    // Fractions for complementary sides can round down to the float just below one.
    if (taken >= 1 - Number.EPSILON / 2)
      throw new Error(`emacsFrame: ${first} (${a}) and ${second} (${b}) leave no main area`);
    return taken;
  };
  const leftRight = sideBudget('left', left?.fraction ?? 0, 'right', right?.fraction ?? 0);
  const topBottom = sideBudget('top', top?.fraction ?? 0, 'bottom', bottom?.fraction ?? 0);
  // The strip gives an unshared pane the rest of the row, or the mean share where that is larger.
  const rest = (taken: number, sides: number): number | undefined =>
    1 - taken >= taken / Math.max(1, sides) ? undefined : Math.max(Number.EPSILON, 1 - taken);
  const mainShare = rest(leftRight, Number(!!left) + Number(!!right));
  const middleShare = rest(topBottom, Number(!!top) + Number(!!bottom));
  // These were measured in the parent main was saved under.
  const {
    pinned: _pinned,
    share,
    size,
    ...placement
  } = (input.main.placement ?? {}) as LayoutPlacement;
  const shareH = typeof share === 'object' ? share.h : share;
  // A width of main's own would outrank the sides' fractions, or leave the frame unfilled.
  const { preferredSize: _preferred, sizing: _sizing, ...hints } = input.main.hints ?? {};
  const main: PresetNode = {
    ...input.main,
    hints,
    placement: {
      ...placement,
      ...(size?.h !== undefined ? { size: { h: size.h } } : {}),
      share: {
        ...(shareH !== undefined ? { h: shareH } : {}),
        ...(mainShare !== undefined ? { w: mainShare } : {}),
      },
    },
  };
  const middle: PresetNode = {
    id: middleId,
    kind: 'group',
    strategy: 'strip',
    config: { axis: 'x', fill: true },
    ...(middleShare !== undefined ? { placement: { share: { h: middleShare } } } : {}),
    children: [left?.node, main, right?.node].filter((n): n is PresetNode => n !== undefined),
  };
  const sides = [top?.node, middle, bottom?.node].filter((n): n is PresetNode => n !== undefined);
  return {
    id: input.id,
    source: 'GNU Emacs 29 display-buffer-in-side-window with window-sides-vertical nil',
    stress: 'pinned side slots around a split main area; deleting a slot shifts the pins after it',
    description: input.description ?? EMACS_SIDE_WINDOWS,
    viewport,
    mechanics: {
      id: rootId,
      kind: 'zone',
      strategy: 'strip',
      config: { axis: 'y', fill: true },
      children: sides,
    },
    data: { nodes },
  };
}

const EMACS_TREE_CSS = `
.xt-zone, .xt-split { border: 0; background: #7f7f7f; }
.xt-pane {
  flex-direction: column-reverse;
  border: 0;
  border-right: 1px solid #7f7f7f;
  background: #fff;
  color: #000;
}
.xt-pane__title {
  border-bottom: 0;
  background: #e5e5e5;
  font: 12px 'DejaVu Sans Mono', Menlo, monospace;
}
.xt-pane__title::before { content: '-UUU:---  '; }
.xt-pane__size { flex: 1; color: #777; }
.emacs-active .xt-pane__title { background: #bfbfbf; }
`;

export const EMACS_PRESET = withReorder(
  styled(
    emacsFrame({
      id: 'emacs-side-windows',
      viewport: { w: 1440, h: 900 },
      left: [
        { buffer: '*dired*', slot: -1, fraction: 0.2 },
        { buffer: '*treemacs*', slot: 0 },
        { buffer: '*imenu-list*', slot: 1 },
      ],
      bottom: [
        { buffer: '*compilation*', slot: 0, fraction: 0.25 },
        { buffer: '*shell*', slot: 1 },
      ],
      main: {
        id: 'main-area',
        kind: 'group',
        strategy: 'strip',
        config: { axis: 'x', fill: true },
        children: [
          { id: 'init-el', kind: 'panel' },
          {
            id: 'main-right',
            kind: 'group',
            strategy: 'strip',
            config: { axis: 'y', fill: true },
            // Deleting one of two windows in an Emacs split leaves the other in its parent.
            autoUnsplit: true,
            children: [
              { id: 'help', kind: 'panel' },
              { id: 'messages', kind: 'panel' },
            ],
          },
        ],
      },
      mainTitles: { 'init-el': 'init.el', help: '*Help*', messages: '*Messages*' },
    }),
    EMACS_TREE_CSS,
    { 'init-el': 'emacs-active' },
  ),
  'handle',
);
