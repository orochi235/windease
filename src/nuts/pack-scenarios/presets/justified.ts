import { prng } from '../../invariants.js';
import type { Preset } from '../../preset.js';
import { type Box, packPreset } from '../helpers.js';

export function flickrJustified(): Preset {
  const rand = prng(320);
  const shapes = [1.5, 0.667, 1.333, 0.75, 1.778, 1, 2.4];
  const aspects = Array.from({ length: 40 }, () => shapes[rand(0, shapes.length - 1)]!);
  const boxes: Box[] = aspects.map((a, i) => [Math.round(a * 320), 320, `photo ${i + 1}`]);
  return packPreset({
    id: 'flickr-justified-rows',
    css: FLICKR_CSS,
    source:
      'flickr/justified-layout defaults: containerWidth 1060, targetRowHeight 320 ±25%, boxSpacing 10, widows left at the target height',
    stress:
      'every row but the last must end exactly at the right edge, each photo keeping its aspect',
    description:
      'Flickr shows photos in justified rows: each row holds photos at a shared height, scaled so the row runs exactly the width of the page, and every photo keeps its shape. Flickr published the algorithm as the open-source justified-layout library, whose defaults aim for 320-pixel rows in a 1060-pixel-wide container with 10 pixels between photos.',
    viewport: { w: 1060, h: 1400 },
    strategy: 'justified',
    // targetRowHeightTolerance 0.25 asks for rows of 240–400px. The floor is a preference:
    // no breaks of these photos at 1060px keep every row above it.
    config: { rowHeight: 320, gap: 10, minRowHeight: 240, maxRowHeight: 400 },
    boxes,
    aspects,
  });
}

export function googlePhotos(): Preset {
  const rand = prng(180);
  const shapes = [1.333, 0.75, 1.778, 0.5625, 1];
  const aspects = Array.from({ length: 36 }, () => shapes[rand(0, shapes.length - 1)]!);
  aspects.splice(7, 0, 4);
  aspects.splice(20, 0, 12);
  const boxes: Box[] = aspects.map((a, i) => [
    Math.round(a * 180),
    180,
    i === 7 ? 'panorama 4:1' : i === 20 ? 'phone panorama 12:1' : `photo ${i + 1}`,
  ]);
  return packPreset({
    id: 'google-photos-panoramas',
    css: PHOTOS_CSS,
    source:
      'Google Photos web grid at 1280px, 180px rows, 4px spacing, with a 4:1 and a 12:1 phone panorama',
    stress:
      'a panorama wider than the viewport mid-feed: it takes a row alone, scaled down to the width, and the rows around it still fill the width',
    description:
      'Google Photos on the web shows a library as rows of photos at a shared height, each photo keeping its own shape, grouped by date in one long scrolling timeline. A panorama shot on a phone can be many times wider than it is tall, so at row height it is wider than the whole window.',
    viewport: { w: 1280, h: 1400 },
    strategy: 'justified',
    config: { rowHeight: 180, gap: 4 },
    boxes,
    aspects,
  });
}

const FLICKR_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #f3f5f6; }
.exotic-pack__box { border: 0; background: linear-gradient(135deg, #5d7a8c, #1d2b36); }
[data-node]:nth-child(3n + 2) .exotic-pack__box { background: linear-gradient(135deg, #e0a96d, #7b3f1f); }
[data-node]:nth-child(3n) .exotic-pack__box { background: linear-gradient(135deg, #9fc5a8, #2c5236); }
.exotic-pack__label { color: #fff; font: 12px 'Helvetica Neue', Arial, sans-serif; }
`;

const PHOTOS_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #fff; }
.exotic-pack__box { border: 0; background: linear-gradient(#9fc3e7, #e8d6b9 55%, #6d8a5b 56%); }
[data-node]:nth-child(2n) .exotic-pack__box { background: linear-gradient(135deg, #d9a6a1, #6e4a6a); }
.exotic-pack__label { color: #fff; font: 12px 'Google Sans', Roboto, system-ui, sans-serif; }
`;
