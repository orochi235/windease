import { prng } from '../invariants.js';
import type { Preset } from '../preset.js';
import { type Box, packPreset } from './helpers.js';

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
