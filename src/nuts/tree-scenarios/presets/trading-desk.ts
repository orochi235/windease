import type { Size } from '../../../layout-types.js';
import { type Preset, styled, titles, withReorder } from '../../preset.js';

/** The desk's strip extents at 3840x2160, less the padding and gaps, which its pixel sizes were fractions of. */
const DESK = { row: 3840 - 2 * 4 - 2 * 4, quotes: 2160 - 2 * 4 - 2 * 4, center: 2160 - 2 * 4 - 4 };
const CENTER_COL = DESK.row - 960 - 1400;
const LADDER_ROW = CENTER_COL - 3 * 4;
const ORDER_BOOK_WIDTH = LADDER_ROW - 3 * 420;

const TRADING_CSS = `
.xt-zone, .xt-split { border: 0; background: #050505; }
.xt-pane { border: 1px solid #2a2f36; background: #0b0e11; color: #c8ccd2; }
.xt-pane__title {
  border-bottom: 0;
  background: #1b2530;
  color: #e8edf2;
  font: 600 11px system-ui, sans-serif;
}
.xt-pane__size { font-family: 'Roboto Mono', Menlo, monospace; }
.td-chart {
  background:
    repeating-linear-gradient(90deg, #0000 0 47px, #1a2129 47px 48px),
    repeating-linear-gradient(#0000 0 31px, #1a2129 31px 32px),
    #0b0e11;
}
.td-ladder { background: linear-gradient(90deg, #0d2a4d 0 33%, #0b0e11 33% 67%, #4d0d12 67%); }
.xt-pane.td-ticket { border-color: #3a6ea5; }
.td-ticket .xt-pane__title { background: #1f4e7a; }
`;

/**
 * A futures desk laid out on a 3840x2160 monitor, in the shape Refinitiv
 * Eikon and TT save a workspace: quote and ladder columns, a chart grid, and
 * floating order tickets at absolute positions. The docked columns are saved
 * as shares of the 4K extents they held, so a 1366x768 laptop scales them in
 * proportion; the tickets keep their 4K pixel positions.
 */
export const TRADING_DESK_PRESET: Preset = withReorder(
  styled(
    {
      id: 'trading-desk-4k',
      source: 'Refinitiv Eikon / TT desktop workspace saved at 3840x2160',
      stress: 'shares taken from a 4K monitor, ladder floors and absolute window positions',
      description:
        "Trading platforms such as Refinitiv Eikon and Trading Technologies' TT let a trader save a workspace spread across a large monitor: quote boards and news on the left, a grid of price charts, a row of MD Trader price ladders (vertical price columns a trader clicks to place orders) and floating order-ticket windows. The workspace records every window's size and position in pixels, so reopening it on a laptop brings back a layout built for a screen almost three times as wide.",
      viewport: { w: 3840, h: 2160 },
      mechanics: {
        id: 'desk',
        kind: 'zone',
        strategy: 'strip',
        config: { axis: 'x', gap: 4, padding: 4, fill: true },
        children: [
          {
            id: 'quotes-col',
            kind: 'group',
            strategy: 'strip',
            config: { axis: 'y', gap: 4, fill: true },
            placement: { share: { w: 960 / DESK.row } },
            children: [
              {
                id: 'quote-board',
                kind: 'panel',
                placement: { share: { h: (DESK.quotes - 1200) / (2 * DESK.quotes) } },
              },
              {
                id: 'time-sales',
                kind: 'panel',
                placement: { share: { h: 1200 / DESK.quotes } },
                hints: { minSize: { w: 200, h: 120 } },
              },
              {
                id: 'news',
                kind: 'panel',
                placement: { share: { h: (DESK.quotes - 1200) / (2 * DESK.quotes) } },
              },
            ],
          },
          {
            id: 'center-col',
            kind: 'group',
            strategy: 'strip',
            config: { axis: 'y', gap: 4, fill: true },
            placement: { share: { w: CENTER_COL / DESK.row } },
            children: [
              {
                id: 'charts',
                kind: 'group',
                strategy: 'grid',
                config: { cols: 2, gap: 4 },
                placement: { share: { h: 1440 / DESK.center } },
                children: [
                  { id: 'chart-es', kind: 'panel' },
                  { id: 'chart-nq', kind: 'panel' },
                  {
                    id: 'chart-cl',
                    kind: 'panel',
                    placement: { span: { cols: 2 } },
                  },
                ],
              },
              {
                id: 'ladders',
                kind: 'group',
                strategy: 'strip',
                config: { axis: 'x', gap: 4, fill: true },
                placement: { share: { h: (DESK.center - 1440) / DESK.center } },
                children: [
                  ...['es', 'nq', 'cl'].map((sym) => ({
                    id: `ladder-${sym}`,
                    kind: 'panel',
                    placement: { share: { w: 420 / LADDER_ROW } },
                    hints: { minSize: { w: 180, h: 200 } },
                  })),
                  {
                    id: 'order-book',
                    kind: 'panel',
                    placement: { share: { w: ORDER_BOOK_WIDTH / LADDER_ROW } },
                    hints: { minSize: { w: ORDER_BOOK_WIDTH, h: 200 } },
                  },
                ],
              },
            ],
          },
          {
            id: 'tickets',
            kind: 'group',
            strategy: 'desktop',
            config: {},
            placement: { share: { w: 1400 / DESK.row } },
            children: [
              {
                id: 'ticket-es',
                kind: 'panel',
                placement: { x: 60, y: 200, size: { w: 520, h: 640 } },
              },
              {
                id: 'ticket-cl',
                kind: 'panel',
                placement: { x: 820, y: 1300, size: { w: 520, h: 640 } },
              },
              {
                id: 'positions',
                kind: 'panel',
                placement: { x: 40, y: 900, size: { w: 1300, h: 360 } },
              },
            ],
          },
        ],
      },
      data: {
        nodes: titles({
          'quote-board': 'Quote board',
          'time-sales': 'Time & sales',
          news: 'News',
          'chart-es': 'ES 5m',
          'chart-nq': 'NQ 5m',
          'chart-cl': 'CL daily',
          'order-book': 'Order book',
          'ticket-es': 'Order ticket ES',
          'ticket-cl': 'Order ticket CL',
          positions: 'Positions',
          ...Object.fromEntries(
            ['es', 'nq', 'cl'].map((sym) => [`ladder-${sym}`, `MD Trader ${sym.toUpperCase()}`]),
          ),
        }),
      },
    },
    TRADING_CSS,
    {
      'chart-es': 'td-chart',
      'chart-nq': 'td-chart',
      'chart-cl': 'td-chart',
      'ladder-es': 'td-ladder',
      'ladder-nq': 'td-ladder',
      'ladder-cl': 'td-ladder',
      'ticket-es': 'td-ticket',
      'ticket-cl': 'td-ticket',
    },
  ),
  'handle',
);

/** The laptop the 4K desk gets restored on. */
export const LAPTOP: Size = { w: 1366, h: 768 };
