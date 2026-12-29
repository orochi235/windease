import { prng } from '../../invariants.js';
import type { Preset } from '../../preset.js';
import { packPreset } from '../helpers.js';

export function texturePackerPow2(): Preset {
  const rand = prng(2048);
  // Skewed toward small: most sprites in a UI or particle sheet are icons.
  const pow2 = () => [8, 8, 16, 16, 16, 32, 32, 64, 128, 256][rand(0, 9)]!;
  const boxes = Array.from({ length: 320 }, () => [pow2(), pow2()] as [number, number]);
  return packPreset({
    id: 'texturepacker-pow2-sheet',
    css: ATLAS_CSS,
    source:
      'TexturePacker "Size constraints: POT" 1024×1024 sheet, rotation allowed, 320 power-of-two sprites 8–256px in file order',
    stress:
      'power-of-two sizes nest closely, though these 320 cannot exactly fill any rectangle inside the sheet: skyline should leave under 3% empty within the bounds of the placed sprites and beat shelf on that measure',
    description:
      'TexturePacker is a tool game developers use to combine hundreds of small images (sprites: icons, particles, interface pieces) into one large texture called a sprite sheet, so the game can load and draw them together. Here every sprite has power-of-two sides (8, 16, 32 pixels and so on), and the "POT" size constraint makes the sheet a power of two as well, which older graphics hardware required. The tool arranges the sprites to waste as little of the sheet as it can.',
    viewport: { w: 1024, h: 1024 },
    strategy: 'skyline',
    // TexturePacker's default "Sort by: Best" tries several orders and keeps the tightest;
    // max-side ties area for the tightest of ours on this sheet.
    config: { sort: ['max-side', 'area'], rotate: true, overflowMode: 'unplaced' },
    boxes,
  });
}

export function stbStripAmongTiles(): Preset {
  const boxes: [number, number][] = Array.from({ length: 1200 }, () => [4, 4]);
  boxes.splice(600, 0, [2048, 8]);
  return packPreset({
    id: 'stb-strip-among-tiles',
    css: ATLAS_CSS,
    source:
      'stb_rect_pack lightmap/gradient atlas, 2048×2048: one 2048×8 ramp texture listed between the first 600 and last 600 of 1200 4×4 tiles',
    stress:
      'stb sorts tallest first, so the full-width strip listed mid-way packs first along the top instead of capping the tiles under it',
    description:
      "stb_rect_pack is a small, widely embedded C library that packs rectangles into a texture atlas, one image holding many small ones, such as font glyphs. This atlas mixes 1,200 tiny 4×4 tiles with one long 2048×8 color ramp (a gradient stored as a strip of texture) that spans the atlas's full width. stb packs into a target of fixed size, never turns a rectangle, and sorts the rectangles tallest first before placing them, whatever order the source files list them in.",
    viewport: { w: 2048, h: 2048 },
    strategy: 'skyline',
    // stb_rect_pack's `rect_height_compare`: tallest first, then widest.
    config: { sort: ['height', 'width'], overflowMode: 'unplaced' },
    boxes,
  });
}

export function kenneySpriteSheet(): Preset {
  const rand = prng(1337);
  const boxes: [number, number][] = Array.from({ length: 300 }, () => {
    const roll = rand(0, 99);
    if (roll < 80) return [rand(16, 48), rand(16, 48)];
    if (roll < 95) return [rand(64, 128), rand(64, 128)];
    return [rand(192, 512), rand(96, 384)];
  });
  return packPreset({
    id: 'kenney-sprite-sheet',
    css: ATLAS_CSS,
    source:
      'Kenney-style 2D game asset pack, 80% tiles/icons, 15% characters, 5% backdrops, packed by TexturePacker into a 2048×2048 max sheet with rotation allowed',
    stress:
      'skewed size distribution: sorted largest first, the backdrops take the top and hundreds of small tiles fill the ragged outline they leave',
    description:
      'Kenney publishes free 2D game art packs whose images come in a few rough sizes: many small tiles and icons, fewer character sprites, and a handful of large backgrounds. The sprite sheets shipped with the packs are made with TexturePacker, which sorts the images largest first, may turn one sideways to fit it, and caps the sheet at a maximum size.',
    viewport: { w: 2048, h: 2048 },
    strategy: 'skyline',
    config: { sort: 'max-side', rotate: true, overflowMode: 'unplaced' },
    boxes,
  });
}

const ATLAS_CSS = `
.windease-zone {
  border: 0;
  border-radius: 0;
  background: repeating-conic-gradient(#cfcfcf 0 25%, #fff 0 50%) 0 0 / 16px 16px;
}
.exotic-pack__box { border: 1px solid rgb(0 0 0 / 35%); background: rgb(255 120 60 / 75%); }
[data-node]:nth-child(5n + 2) .exotic-pack__box { background: rgb(80 170 255 / 75%); }
[data-node]:nth-child(5n + 3) .exotic-pack__box { background: rgb(110 200 90 / 75%); }
[data-node]:nth-child(5n + 4) .exotic-pack__box { background: rgb(250 200 50 / 75%); }
[data-node]:nth-child(5n) .exotic-pack__box { background: rgb(190 110 230 / 75%); }
`;
