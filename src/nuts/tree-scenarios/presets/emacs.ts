import type { Size } from '../../../layout-types.js';
import { type Preset, type PresetNode, styled, titles, withReorder } from '../../preset.js';
import { type PresetNodeData, slug } from './ids.js';

/** One side window, as `display-buffer-in-side-window` takes it in `display-buffer-alist`. */
export interface EmacsSideWindow {
  buffer: string;
  slot: number;
  /** `window-width` (left/right) or `window-height` (top/bottom), as a frame fraction. */
  fraction?: number;
}

const EMACS_SIDE_WINDOWS =
  'GNU Emacs can reserve side windows along the edges of its frame for helper buffers, such as a file tree on the left and a compilation log and shell at the bottom, while ordinary editing windows fill the middle. Each side window keeps a numbered slot along its edge, and ordinary window commands like C-x 1 (delete other windows) leave side windows alone.';

/**
 * An Emacs frame with side windows. `window-sides-vertical` nil (the default)
 * lets top and bottom sides span the frame, so left and right sit between
 * them. Side windows are ordered by `slot` and pinned there, which is how a
 * slot keeps its place when a neighbor is deleted.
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
  const side = (
    name: string,
    windows: EmacsSideWindow[] | undefined,
    axis: 'x' | 'y',
  ): PresetNode | undefined => {
    if (!windows || windows.length === 0) return undefined;
    const sorted = [...windows].sort((a, b) => a.slot - b.slot);
    const fraction = sorted[0]?.fraction ?? 0.2;
    nodes[`side-${name}`] = { meta: { title: `${name} side`, windowSide: name } };
    for (const w of sorted)
      nodes[slug(w.buffer)] = { meta: { title: w.buffer, windowSlot: w.slot } };
    return {
      id: `side-${name}`,
      kind: 'group',
      strategy: 'strip',
      config: { axis, fill: true },
      // A left or right side sits in the middle row, a top or bottom side in the frame's column.
      placement: { share: axis === 'y' ? { w: fraction } : { h: fraction } },
      children: sorted.map((w, i) => ({
        id: slug(w.buffer),
        kind: 'panel',
        placement: { pinned: i },
      })),
    };
  };
  const left = side('left', input.left, 'y');
  const right = side('right', input.right, 'y');
  const top = side('top', input.top, 'x');
  const bottom = side('bottom', input.bottom, 'x');
  const middle: PresetNode = {
    id: 'frame-middle',
    kind: 'group',
    strategy: 'strip',
    config: { axis: 'x', fill: true },
    children: [left, input.main, right].filter((n): n is PresetNode => n !== undefined),
  };
  const sides = [top, middle, bottom].filter((n): n is PresetNode => n !== undefined);
  return {
    id: input.id,
    source: 'GNU Emacs 29 display-buffer-in-side-window with window-sides-vertical nil',
    stress: 'pinned side slots around a split main area; deleting a slot shifts the pins after it',
    description: input.description ?? EMACS_SIDE_WINDOWS,
    viewport,
    mechanics: {
      id: 'frame',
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
