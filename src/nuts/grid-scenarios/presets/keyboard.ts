import { type Preset, styled, titles } from '../../preset.js';
import type { Halves } from './nodes.js';

/** One key with its id, quarter units (1u = 4 cells), printed legend and optional title. */
type Key = readonly [id: string, quarters: number, legend: string, title?: string];
const key = (id: string, quarters = 4, legend = id, title = legend): Key => [
  id,
  quarters,
  legend,
  title,
];
const letterKeys = (s: string) => [...s].map((c) => key(c, 4, c.toUpperCase()));

const ANSI_60_ROWS: Key[][] = [
  [
    key('grave', 4, '`'),
    ...letterKeys('1234567890'),
    key('minus', 4, '-'),
    key('equal', 4, '='),
    key('backspace', 8, 'Backspace'),
  ],
  [
    key('tab', 6, 'Tab'),
    ...letterKeys('qwertyuiop'),
    key('lbracket', 4, '['),
    key('rbracket', 4, ']'),
    key('backslash', 6, '\\'),
  ],
  [
    key('caps', 7, 'Caps'),
    ...letterKeys('asdfghjkl'),
    key('semicolon', 4, ';'),
    key('quote', 4, "'"),
    key('enter', 9, 'Enter'),
  ],
  [
    key('lshift', 9, 'Shift', 'Left Shift'),
    ...letterKeys('zxcvbnm'),
    key('comma', 4, ','),
    key('period', 4, '.'),
    key('slash', 4, '/'),
    key('rshift', 11, 'Shift', 'Right Shift'),
  ],
  [
    key('lctrl', 5, 'Ctrl', 'Left Control'),
    key('lwin', 5, 'Win', 'Left Windows'),
    key('lalt', 5, 'Alt', 'Left Alt'),
    key('space', 25, '', 'Space'),
    key('ralt', 5, 'Alt', 'Right Alt'),
    key('rwin', 5, 'Win', 'Right Windows'),
    key('menu', 5, 'Menu'),
    key('rctrl', 5, 'Ctrl', 'Right Control'),
  ],
];

/** The board's keys, spans in cells of `quartersPerCell` quarter units. The legends are data. */
const keyboard = (id: string, cols: number, quartersPerCell: number, title: string): Halves => ({
  mechanics: {
    id,
    kind: 'group',
    strategy: 'grid',
    config: { cols, gap: 2, padding: 6 },
    children: ANSI_60_ROWS.flat().map(([k, quarters]) => ({
      id: `key-${k}`,
      placement: { span: { cols: quarters / quartersPerCell } },
    })),
  },
  data: {
    nodes: {
      ...titles({ [id]: title }),
      ...Object.fromEntries(
        ANSI_60_ROWS.flat().map(([k, , legend, name = legend]) => [
          `key-${k}`,
          { meta: { title: name, legend } },
        ]),
      ),
    },
  },
});

const KEYBOARD_CSS = `
& { background: #2f3136; border-radius: 10px; }
.xg-tile {
  align-items: flex-start;
  padding: 3px 6px;
  border-radius: 4px;
  background: #e9e9e9;
  box-shadow: inset 0 -4px 0 #c4c4c4, 0 1px 0 #111;
  color: #333;
  font: 11px 'Helvetica Neue', Arial, sans-serif;
}
`;

export const KEYBOARD_PRESETS: Preset[] = [
  styled(
    {
      id: 'keyboard-ansi-60',
      source:
        'ANSI 60% keyboard (1.25u/1.5u/1.75u/2.25u/2.75u/6.25u keys) at quarter-unit resolution',
      stress:
        'fractional key widths as integer spans of a 60-column grid; every row must sum to exactly 15u',
      description:
        'A 60% keyboard is a compact US (ANSI) layout with no function row, arrow keys or number pad: five rows of keys, each row 15 standard key widths long. Most keys are one unit (1u) wide, while Tab, Caps Lock, Shift, Enter, Backspace, the bottom-row modifiers and the space bar are wider, in quarter-unit steps such as 1.25u, 1.5u, 2.25u and 6.25u.',
      viewport: { w: 900, h: 300 },
      ...keyboard('keyboard', 60, 1, 'ANSI 60%'),
    },
    KEYBOARD_CSS,
  ),
  styled(
    {
      id: 'keyboard-ansi-60-units',
      source:
        'ANSI 60% keyboard written with keycap `u` sizes as spans (Tab 1.5, Enter 2.25, Space 6.25)',
      stress:
        'fractional spans: grid floors them to whole cells, so the rows no longer sum to 15 and keys wrap onto the wrong row',
      description:
        "The same 60% ANSI keyboard, with each key's width written as its keycap size in key units, 1.5 for Tab, 2.25 for Enter and 6.25 for the space bar, the way keycap sizes are usually quoted.",
      viewport: { w: 900, h: 300 },
      ...keyboard('keyboard-u', 15, 4, 'ANSI 60%, u spans'),
    },
    KEYBOARD_CSS,
  ),
];
