import { prng } from '../../invariants.js';
import type { Preset } from '../../preset.js';
import { packPreset } from '../helpers.js';

/** Approximate em-relative advance of a proportional sans (Roboto-like) for visible ASCII. */
function advance(ch: string): number {
  if ("iljI!|.,:;'`".includes(ch)) return 0.28;
  if ('frt()[]{}"'.includes(ch)) return 0.38;
  if ('mwMW@%'.includes(ch)) return 0.85;
  if (ch >= 'A' && ch <= 'Z') return 0.64;
  return 0.54;
}

function glyphHeight(ch: string): number {
  if ('gjpqy'.includes(ch)) return 0.95;
  if (ch >= 'a' && ch <= 'z' && !'bdfhklt'.includes(ch)) return 0.72;
  if ('.,-_~\'"`^*'.includes(ch)) return 0.45;
  return 1;
}

/**
 * The visible ASCII (U+0021–U+007E) glyph boxes an SDF generator emits at `em` px, `pad` px
 * each side. A space has no outline, so it gets no box.
 */
export function asciiGlyphBoxes(em: number, pad: number, seed: number): [number, number, string][] {
  const rand = prng(seed);
  const out: [number, number, string][] = [];
  for (let code = 33; code < 127; code++) {
    const ch = String.fromCharCode(code);
    // ±1px: hinting and the bounds rounding msdf-atlas-gen applies per glyph.
    const jitter = () => rand(0, 2) - 1;
    out.push([
      Math.round(advance(ch) * em) + 2 * pad + jitter(),
      Math.round(glyphHeight(ch) * em * 1.2) + 2 * pad + jitter(),
      ch,
    ]);
  }
  return out;
}

export function sdfGlyphAtlas(): Preset {
  return packPreset({
    id: 'msdf-ascii-glyph-atlas',
    css: MSDF_CSS,
    source:
      'msdf-atlas-gen, visible ASCII at 32px em with pxrange 4, glyph boxes in codepoint order',
    stress:
      'near-identical sizes with ±1px jitter: in shelf rows, a glyph growing 1px taller moves none sideways and none down by more than 1px; masonry re-columns the atlas when its narrowest glyph narrows',
    description:
      "msdf-atlas-gen renders a font's glyphs into a texture atlas as multi-channel signed distance fields, which let a game or 3D app draw sharp text at any size from one small image. Each visible ASCII character becomes a box sized to that glyph plus a few pixels of padding, so the boxes differ only slightly, and they are packed in character-code order.",
    viewport: { w: 512, h: 512 },
    strategy: 'shelf',
    config: { gap: 2 },
    boxes: asciiGlyphBoxes(32, 4, 95),
  });
}

export function cjkGlyphAtlas(): Preset {
  const rand = prng(3755);
  const boxes: [number, number][] = Array.from({ length: 3755 }, () => [
    34 + rand(0, 2) - 1,
    34 + rand(0, 2) - 1,
  ]);
  return packPreset({
    id: 'troika-cjk-glyph-atlas',
    css: MSDF_CSS,
    source:
      'troika-three-text SDF atlas for the 3755 GB2312 level-1 hanzi, 26px glyphs + 4px padding',
    stress:
      'thousands of square-ish glyphs jittered ±1px, more than 2048×2048 holds, so the atlas grows past its viewport: segment churn for skyline, 1px-narrower columns for masonry',
    description:
      'troika-three-text draws text in 3D scenes built with three.js, rendering each glyph it needs into a signed-distance-field atlas texture. A Chinese interface needs thousands of glyphs: the 3,755 most common characters of the GB2312 standard, all roughly square and nearly the same size.',
    viewport: { w: 2048, h: 2048 },
    strategy: 'skyline',
    config: { gap: 1 },
    boxes,
  });
}

const MSDF_CSS = `
.windease-zone { border: 0; border-radius: 0; background: #000; }
.exotic-pack__box {
  display: grid;
  place-items: center;
  border: 0;
  background: radial-gradient(#f0f 0 30%, #0ff 45%, #ff0 60%, #0000 70%);
}
.exotic-pack__label { color: #fff; font: bold 14px monospace; mix-blend-mode: difference; }
`;
