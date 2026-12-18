import { prng } from '../../invariants.js';
import type { Preset } from '../../preset.js';
import { type Box, packPreset } from '../helpers.js';

export function newspaperMobile(): Preset {
  const boxes: Box[] = [
    [840, 560, 'lead story photo'],
    [400, 267, 'second story photo'],
    [400, 120, 'second story brief'],
    [260, 173, 'opinion photo'],
    [260, 90, 'opinion brief'],
    [260, 90, 'opinion brief'],
    [620, 349, 'video module (16:9)'],
    [180, 120, 'weather'],
    [180, 180, 'crossword promo'],
    [400, 267, 'third story photo'],
    [300, 250, 'ad: medium rectangle'],
    [320, 50, 'ad: mobile banner'],
    [970, 250, 'ad: billboard'],
  ];
  return packPreset({
    id: 'newspaper-front-on-phone',
    css: NEWSPAPER_CSS,
    source:
      'Broadsheet homepage modules sized for a 1280px desktop grid, fixed-aspect, dropped into a 375px phone',
    stress:
      'six of the thirteen modules wider than the container: each must sit alone at x 0 and report width overflow',
    description:
      'A newspaper homepage is built from modules, such as a lead photo, story briefs, a video and ads in standard sizes like the 300×250 medium rectangle and the 970×250 billboard, each designed at a fixed width for a desktop grid. Sites normally switch to a separate one-column layout on phones; this is the case where the desktop modules reach a 375-pixel-wide phone screen unchanged.',
    viewport: { w: 375, h: 800 },
    strategy: 'shelf',
    config: { gap: 12 },
    boxes,
  });
}

export function explorerAt125(): Preset {
  const rand = prng(125);
  // 96px icon tiles at 125% scaling are 76.8 CSS px; labels wrap to 1–3 lines of 19.2px.
  const boxes: Box[] = Array.from({ length: 40 }, (_, i) => {
    const wraps = rand(0, 2);
    const names = [`Report-${i + 1}`, `Research plan-${i + 1}`, `Team planning notes-${i + 1}`];
    return [76.8, 96 + wraps * 19.2, names[wraps]!];
  });
  return packPreset({
    id: 'explorer-icons-125pct',
    css: EXPLORER_CSS,
    source: 'Windows Explorer "Large icons" view at 125% display scaling in a 768 CSS px pane',
    stress: 'fractional sizes that tile the width exactly: ten 76.8px tiles must share a row',
    description:
      'Windows File Explorer\'s "Large icons" view shows each file as a fixed-width tile, its icon above its name, with long names wrapping onto up to three lines so tiles in a row can differ in height. Resizing the window reflows the tiles into more or fewer per row. At 125% display scaling Windows draws everything 1.25 times larger, so sizes measured in unscaled pixels come out fractional.',
    viewport: { w: 768, h: 600 },
    strategy: 'shelf',
    boxes,
  });
}

const NEWSPAPER_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #f9f7f1; }
.exotic-pack__box {
  border: 0;
  border-top: 1px solid #121212;
  background: linear-gradient(#0000 0 26px, #d9d4c7 26px) padding-box;
}
.exotic-pack__label {
  padding: 4px 0;
  color: #121212;
  font: bold 15px Georgia, 'Times New Roman', serif;
}
`;

const EXPLORER_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #fff; }
.exotic-pack__box {
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 1px solid #0000;
  background: none;
}
.exotic-pack__box:hover { border-color: #cce8ff; background: #e5f3ff; }
.exotic-pack__box::before {
  content: '';
  width: 48px;
  height: 38px;
  margin: 6px 0 4px;
  border-radius: 2px 8px 3px 3px;
  background: linear-gradient(#ffe38a, #f4b73f);
}
.exotic-pack__label { width: 11ch; white-space: normal; text-align: center; color: #000; font: 11px/19.2px ui-monospace, monospace; }
`;
