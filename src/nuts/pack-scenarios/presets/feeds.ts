import { prng } from '../../invariants.js';
import type { Preset } from '../../preset.js';
import { type Box, packPreset } from '../helpers.js';

/** Pinterest's pin width is 236px; its images keep their aspect, plus a ~50px caption footer. */
export function pinterestFeed(): Preset {
  const rand = prng(236);
  const boxes: Box[] = Array.from({ length: 48 }, (_, i) => [
    236,
    rand(150, 700) + 50,
    `pin ${i + 1}`,
  ]);
  boxes.splice(9, 0, [1200, 320, 'shopping spotlight']);
  return packPreset({
    id: 'pinterest-home-feed',
    css: PINTEREST_CSS,
    source:
      'Pinterest home feed at 1020px: 236px pins, 16px gutter, with an oversized shopping module',
    stress:
      'one module wider than the whole feed: masonry must clamp its span to the column count and start it at x 0, leaving 180px of horizontal overflow',
    description:
      "Pinterest's home feed is a masonry layout: fixed-width columns of pins (images with a short caption below), each pin as tall as its image needs, with each new pin going into whichever column is currently shortest. The columns sit centered in the page, and more pins load as the user scrolls. Partway down, a shopping module spans all four columns and extends beyond the feed edge.",
    viewport: { w: 1020, h: 900 },
    strategy: 'column',
    config: { columnWidth: 236, gap: 16, justify: 'center' },
    boxes,
  });
}

export function unsplashGrid(): Preset {
  const rand = prng(416);
  // Common Unsplash aspect ratios at the 416px column width: 3:2, 2:3, 4:5, 16:9, 1:1.
  const heights = [277, 624, 520, 234, 416];
  const boxes: Box[] = Array.from({ length: 45 }, (_, i) => [
    416,
    heights[rand(0, 4)]!,
    `photo ${i + 1}`,
  ]);
  return packPreset({
    id: 'unsplash-three-column',
    css: UNSPLASH_CSS,
    source:
      'Unsplash search results at 1296px: three 416px columns, 24px gutter, real aspect-ratio mix',
    stress:
      'container exactly 3 columns + 2 gutters wide: an off-by-one in the column count drops to two',
    description:
      'Unsplash, a free stock-photo site, shows search results in three columns of photos, each photo keeping its own shape (landscape, portrait or square), so the columns end at different heights. More results load as the user scrolls, and narrower windows get fewer columns.',
    viewport: { w: 1296, h: 1200 },
    strategy: 'column',
    config: { columnWidth: 416, gap: 24 },
    boxes,
  });
}

export function googleKeep(): Preset {
  const rand = prng(240);
  const boxes: Box[] = Array.from({ length: 40 }, (_, i) => [240, rand(60, 400), `note ${i + 1}`]);
  boxes.splice(3, 0, [240, 4000, 'packing checklist (212 items)']);
  return packPreset({
    id: 'google-keep-notes',
    css: KEEP_CSS,
    source: 'Google Keep grid view at 1024px: 240px notes, 16px gutter, one 212-item checklist',
    stress:
      'one note ten times as tall as the next tallest: every later note must avoid its column',
    description:
      'Google Keep, a note-taking app, shows notes as cards in its grid view: every card is the same width and as tall as its content, and the cards fill columns like a masonry wall. Users drag a card to reorder it. A long checklist becomes one very tall card among short ones.',
    viewport: { w: 1024, h: 900 },
    strategy: 'column',
    config: { gap: 16, reorder: true, touchScroll: 'hold' },
    boxes,
  });
}

export const PINTEREST_CSS = `
.windease-zone { border: 0; background: #fff; }
.exotic-pack__box { border: 0; border-radius: 16px; background: #e9e4dc; }
[data-node]:nth-child(4n + 2) .exotic-pack__box { background: #c9d6cf; }
[data-node]:nth-child(4n + 3) .exotic-pack__box { background: #e2c7c0; }
[data-node]:nth-child(4n) .exotic-pack__box { background: #cfd3e3; }
.exotic-pack__label { padding: 8px 12px; color: #111; font: 600 14px system-ui, sans-serif; }
`;

const UNSPLASH_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #fff; }
.exotic-pack__box { border: 0; background: linear-gradient(160deg, #8a9bb0, #3e4a57); }
[data-node]:nth-child(3n + 2) .exotic-pack__box { background: linear-gradient(160deg, #d8c3a5, #7a6048); }
[data-node]:nth-child(3n) .exotic-pack__box { background: linear-gradient(160deg, #a7c4a0, #3f5e3a); }
.exotic-pack__label { color: #fff; font: 14px system-ui, sans-serif; }
`;

const KEEP_CSS = `
.windease-zone { border: 0; background: #fff; }
.exotic-pack__box {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background: #fff;
  font: 14px Roboto, system-ui, sans-serif;
}
[data-node]:nth-child(5n + 2) .exotic-pack__box { border-color: #0000; background: #fff8b8; }
[data-node]:nth-child(5n + 4) .exotic-pack__box { border-color: #0000; background: #e2f6d3; }
[data-node]:nth-child(7n) .exotic-pack__box { border-color: #0000; background: #faafa8; }
.exotic-pack__label { padding: 12px 16px 0; color: #202124; font-weight: 500; }
`;
