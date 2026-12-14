import { type Preset, type PresetData, type PresetNode, styled } from '../../preset.js';
import type { Halves } from './nodes.js';

const cell = (ref: string, frozen?: { at: number; sticky: true | 'x' | 'y' }): PresetNode => ({
  id: `cell-${ref}`,
  placement: frozen === undefined ? {} : { pinned: frozen.at, sticky: frozen.sticky },
});

/**
 * Excel with row 1 and column A frozen alongside the headings. Frozen cells
 * keep their child order index and stick on each frozen axis. Their
 * references are data.
 */
function frozenSheet(): Halves {
  const COLS = 10;
  const ROWS = 30;
  const children: PresetNode[] = [];
  const nodes: NonNullable<PresetData['nodes']> = { sheet: { meta: { title: 'Book1 — Sheet1' } } };
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const index = r * COLS + c;
      const ref =
        r === 0
          ? c === 0
            ? 'corner'
            : String.fromCharCode(64 + c)
          : c === 0
            ? `row${r}`
            : `${String.fromCharCode(64 + c)}${r}`;
      const header = r === 0 || c === 0;
      const frozenRow = r <= 1;
      const frozenCol = c <= 1;
      const sticky = frozenRow && frozenCol ? true : frozenRow ? 'y' : 'x';
      children.push(cell(ref, frozenRow || frozenCol ? { at: index, sticky } : undefined));
      nodes[`cell-${ref}`] = {
        meta: { title: r > 0 && c === 0 ? String(r) : ref },
        ...(header ? { className: 'xl-head' } : {}),
      };
    }
  }
  return {
    mechanics: {
      id: 'sheet',
      kind: 'group',
      strategy: 'grid',
      // Excel's defaults at 100%: 64px columns, 20px rows, a narrow row-number column.
      config: {
        cols: COLS,
        gap: 1,
        cell: { w: 64, h: 20 },
        tracks: { cols: [32], rows: [20] },
        overflowMode: 'scroll',
        resizable: true,
      },
      children,
    },
    data: { nodes },
  };
}

const EXCEL_CSS = `
& { background: #d4d4d4; border-radius: 0; }
.xg-tile {
  justify-content: center;
  padding: 0 4px;
  border-radius: 0;
  background: #fff;
  color: #000;
  font: 12px Calibri, Carlito, 'Segoe UI', sans-serif;
}
.xg-tile.xl-head { align-items: center; background: #f3f3f3; color: #444; }
`;

export const EXCEL_PRESETS: Preset[] = [
  styled(
    {
      id: 'excel-frozen-panes',
      source: 'Excel with row 1 and column A frozen, in a window smaller than the sheet',
      stress:
        'headings, row 1, and column A pinned and sticky on their axes in a grid that scrolls both ways',
      description:
        'An Excel spreadsheet with Freeze Panes set so that row 1 and column A stay on screen alongside the headings while the rest of the sheet scrolls. Users set it from View > Freeze Panes and then scroll as usual, in either direction.',
      viewport: { w: 360, h: 125 },
      ...frozenSheet(),
    },
    EXCEL_CSS,
  ),
];
