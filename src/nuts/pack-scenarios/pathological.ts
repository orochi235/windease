import { prng } from '../invariants.js';
import type { Preset } from '../preset.js';
import { type Box, packPreset, repeat } from './helpers.js';
import { PINTEREST_CSS } from './presets/feeds.js';

const GNOME_GRID_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #242424; }
.exotic-pack__box { border: 0; border-radius: 14px; background: linear-gradient(#62a0ea, #1c71d8); }
[data-node]:nth-child(5n + 2) .exotic-pack__box { background: linear-gradient(#8ff0a4, #26a269); }
[data-node]:nth-child(5n + 3) .exotic-pack__box { background: linear-gradient(#ffbe6f, #e66100); }
[data-node]:nth-child(5n + 4) .exotic-pack__box { background: linear-gradient(#dc8add, #813d9c); }
[data-node]:nth-child(5n) .exotic-pack__box { background: linear-gradient(#f6f5f4, #9a9996); }
`;

const SPARKLINE_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #0d1117; }
.exotic-pack__box { border: 0; background: #3fb950; }
[data-node]:nth-child(2n) .exotic-pack__box { background: #238636; }
`;

const LOG_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #1e1e1e; }
.exotic-pack__box { border: 0; background: #d4d4d4; }
[data-node]:nth-child(2n) .exotic-pack__box { background: #569cd6; }
`;

const SETTINGS_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #f2f2f7; }
.exotic-pack__box {
  display: flex;
  align-items: center;
  border: 0;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 0 0 0.5px rgb(0 0 0 / 12%);
}
.exotic-pack__box::after { content: '›'; margin: 0 12px 0 auto; color: #c7c7cc; font: 20px system-ui; }
.exotic-pack__label { padding: 0 12px; color: #000; font: 13px -apple-system, system-ui, sans-serif; }
`;

const BOOTSTRAP_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #fff; }
.exotic-pack__box {
  border: 1px solid rgb(0 0 0 / 17.5%);
  border-radius: 6px;
  background: linear-gradient(#e9ecef 0 45%, #fff 45%);
}
.exotic-pack__label { color: #212529; font: 16px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
`;

const TOOLBAR_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #f3f3f3; }
.exotic-pack__box {
  border: 1px solid #c4c4c4;
  border-radius: 4px;
  background: linear-gradient(#fff, #ececec);
}
.exotic-pack__box:hover { background: #e5f1fb; border-color: #0078d4; }
`;

const CHIPS_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #fef7ff; }
.exotic-pack__box { border: 1px solid #79747e; border-radius: 8px; background: #e8def8; }
`;

const MASONRY_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #fff; }
.exotic-pack__box { border: 2px solid rgb(0 0 0 / 50%); border-radius: 5px; background: #d26; }
[data-node]:nth-child(3n + 2) .exotic-pack__box { background: #c25; }
[data-node]:nth-child(3n) .exotic-pack__box { background: #e14; }
`;

const FEED_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #fafafa; }
.exotic-pack__box { border: 1px solid #dbdbdb; border-radius: 4px; background: linear-gradient(160deg, #e8c39e, #b0766a); }
[data-node]:nth-child(2n) .exotic-pack__box { background: linear-gradient(160deg, #a1c4fd, #c2e9fb); }
`;

const PAPER_CSS = `
.windease-zone { border: 1px solid #000; border-radius: 0; background: #fff; }
.exotic-pack__box { border: 1px solid #000; background: #d9d9d9; }
[data-node]:nth-child(2n) .exotic-pack__box { background: #bfbfbf; }
.exotic-pack__label { font: 11px 'Times New Roman', Times, serif; }
`;

/** Edge cases a real feed reaches, each named for where it does. */
export const PATHOLOGY_PRESETS: Preset[] = [
  packPreset({
    id: 'identical-squares',
    css: GNOME_GRID_CSS,
    source:
      'App launcher grid (iOS home screen, GNOME app grid): 500 identical 64px icons, 8px gap',
    stress: 'identical sizes: all three packers should agree on one row-major grid',
    description:
      'An app launcher grid, like the iPhone home screen or the GNOME app grid, where every icon is the same 64-pixel square. Icons fill each row left to right and wrap to the next, and hundreds of installed apps make one long, perfectly regular grid.',
    viewport: { w: 1000, h: 600 },
    strategy: 'skyline',
    config: { gap: 8 },
    boxes: repeat(500, [64, 64]),
  }),
  packPreset({
    id: 'vertical-needles',
    css: SPARKLINE_CSS,
    source: 'Sparkline/bar-chart atlas: 400 1×10000 column textures',
    stress: '1px-wide items: masonry’s default column width becomes 1, so 300 columns',
    description:
      'A charting app that stores each bar of a bar chart or sparkline as its own texture, every one a single pixel wide and thousands of pixels tall. Four hundred of them go into a texture only a few hundred pixels wide.',
    viewport: { w: 300, h: 1000 },
    strategy: 'column',
    boxes: repeat(400, [1, 10000]),
  }),
  packPreset({
    id: 'horizontal-needles',
    css: LOG_CSS,
    source: 'Log-viewer line textures: 10000×1 rows interleaved with 1×1 dots',
    stress: 'every other item is 12× wider than the container; dots must not tuck under a needle',
    description:
      'A log viewer that renders each log line to its own texture, one pixel tall and far wider than the screen, with tiny one-pixel marks between the lines. All of them go into one atlas narrower than any single line.',
    viewport: { w: 800, h: 400 },
    strategy: 'skyline',
    boxes: Array.from({ length: 100 }, (_, i): Box => (i % 2 ? [1, 1] : [10000, 1])),
  }),
  packPreset({
    id: 'exact-container-width',
    css: SETTINGS_CSS,
    source:
      'Settings list rows (macOS System Settings, Android preferences): full-width 800×30 rows, 8px gap',
    stress: 'every item exactly the container width: one per row, no width overflow',
    description:
      "A settings screen, like macOS System Settings or Android's preferences, is a list of rows that each span the full width of the window. Nothing sits beside a row, so each one starts a new line.",
    viewport: { w: 800, h: 400 },
    strategy: 'shelf',
    config: { gap: 8 },
    boxes: repeat(20, [800, 30]),
  }),
  packPreset({
    id: 'width-plus-gap-fits',
    css: BOOTSTRAP_CSS,
    source: 'Bootstrap-style 4-up card row: 4×244 + 3×8 = 1000 exactly',
    stress: 'n·w + (n−1)·gap equals the width: n per row, not n−1',
    description:
      'A web page row of cards, Bootstrap style, whose widths were chosen so that four cards plus the three gaps between them come to exactly the width of the 1000-pixel container.',
    viewport: { w: 1000, h: 600 },
    strategy: 'shelf',
    config: { gap: 8 },
    boxes: repeat(12, [244, 100]),
  }),
  packPreset({
    id: 'width-plus-gap-one-over',
    css: BOOTSTRAP_CSS,
    source: 'The same 4-up card row with cards one pixel too wide',
    stress: 'n·w + (n−1)·gap exceeds the width by 1px: n−1 per row',
    description:
      'The same row of cards, but each card is one pixel too wide, so four cards and their gaps overshoot the 1000-pixel container by 4 pixels and the fourth card wraps to the next row.',
    viewport: { w: 1000, h: 600 },
    strategy: 'shelf',
    config: { gap: 8 },
    boxes: repeat(12, [245, 100]),
  }),
  packPreset({
    id: 'equal-sixths',
    css: TOOLBAR_CSS,
    source: 'A toolbar of six tiles each computed as width / 6 (flex: 1 1 0 measured back into px)',
    stress: 'six 100/6 widths sum past 100 in floating point: the last must not wrap',
    description:
      "A toolbar of six equal buttons laid out with CSS flexbox, each told to take an equal share of the width, then measured back into pixel widths. One sixth of the toolbar is a width a computer's floating-point numbers cannot store exactly.",
    viewport: { w: 100, h: 100 },
    strategy: 'shelf',
    boxes: repeat(6, [100 / 6, 20]),
  }),
  packPreset({
    id: 'gap-dominates',
    css: CHIPS_CSS,
    source: 'Material spacing token misapplied: 16px chips with a 64px gap',
    stress: 'gap four times the item size: the gap, not the items, sets the pitch',
    description:
      'A row of small 16-pixel chips, such as compact tags or status dots, where a designer applied a 64-pixel spacing token meant for page sections, so the space between chips is four times the size of the chips themselves.',
    viewport: { w: 400, h: 400 },
    strategy: 'column',
    config: { gap: 64 },
    boxes: repeat(100, [16, 16]),
  }),
  packPreset({
    id: 'masonry-images-loading',
    css: MASONRY_CSS,
    source: 'Masonry.js before imagesLoaded fires: every third tile has no measured size yet',
    stress:
      'unsized items interleaved: they go to unplaced, and never shift or drop the sized ones',
    description:
      'A Masonry.js image wall on a web page that has just loaded: the images have not finished downloading, so a third of the tiles have no known size yet. Pages usually wait for the imagesLoaded library to report each image ready and then lay the wall out again.',
    viewport: { w: 800, h: 600 },
    strategy: 'column',
    config: { gap: 10 },
    boxes: Array.from(
      { length: 30 },
      (_, i): Box => (i % 3 === 2 ? null : [250, 100 + ((i * 37) % 200)]),
    ),
  }),
  packPreset({
    id: 'ascending-heights',
    css: FEED_CSS,
    source: 'Chronological photo feed that happens to grow taller: the order NFDH sorts away from',
    stress: 'next-fit shelf with heights ascending: each row’s tallest item arrives last',
    description:
      'A photo feed shown in the order the photos were taken, where the photos happen to get steadily taller as the feed goes on. Photos fill rows left to right in feed order, without being sorted by size first.',
    viewport: { w: 1000, h: 1000 },
    strategy: 'shelf',
    config: { gap: 4 },
    boxes: Array.from({ length: 60 }, (_, i): Box => [100 + ((i * 53) % 90), 10 + i * 10]),
  }),
  packPreset({
    id: 'staircase-widths',
    css: PAPER_CSS,
    source:
      'Skyline worst case from Jylänki, “A Thousand Ways to Pack the Bin” (2010): widths stepping down by 1px',
    stress:
      'every item leaves a new outline segment: skyline’s segment list grows toward the width',
    description:
      'A texture atlas whose images arrive widest first, each one pixel narrower than the one before, with short heights that repeat in a cycle. It is a constructed worst case for rectangle packing rather than a real asset set.',
    viewport: { w: 1000, h: 1000 },
    strategy: 'skyline',
    boxes: Array.from({ length: 300 }, (_, i): Box => [300 - i, 1 + (i % 7)]),
  }),
  packPreset({
    id: 'narrower-than-a-pin',
    css: PINTEREST_CSS,
    source: 'Pinterest feed in a 200px split-screen pane, narrower than one 236px pin',
    stress: 'container narrower than the column width: one column, every pin overflows by 36px',
    description:
      "Pinterest's feed opened in a split-screen pane only 200 pixels wide, narrower than a single pin, which is 236 pixels wide in the desktop feed.",
    viewport: { w: 200, h: 800 },
    strategy: 'column',
    config: { columnWidth: 236, gap: 16 },
    boxes: repeat(12, [236, 300]),
  }),
];

function tenThousand(): Preset {
  const rand = prng(10_000);
  return packPreset({
    id: 'ten-thousand-thumbnails',
    source: 'A 10,000-image library grid (Lightroom, Photos) with thumbnails 40–200px on each side',
    stress: 'scale: every packer must finish 10k items well inside a frame budget’s worst case',
    description:
      'A photo library of 10,000 images, as in Adobe Lightroom or Apple Photos, shown as a grid of thumbnails of mixed sizes between 40 and 200 pixels on a side. Users scroll through the whole library as one continuous grid.',
    viewport: { w: 1920, h: 1080 },
    strategy: 'skyline',
    config: { gap: 4 },
    boxes: Array.from({ length: 10_000 }, (): Box => [rand(40, 200), rand(40, 200)]),
  });
}

/** Too big to render node-by-node in a story; tests only. */
export const HEAVY_PRESETS: Preset[] = [tenThousand()];
