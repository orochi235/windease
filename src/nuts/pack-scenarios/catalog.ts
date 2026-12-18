import type { Preset } from '../preset.js';
import { PATHOLOGY_PRESETS } from './pathological.js';
import { PRESETS } from './presets/index.js';
import { packItemCount } from './strategies.js';

/** Presets small enough to render through the React layer. Importing this must not build `HEAVY_PRESETS`. */
export const STORY_PRESETS: Preset[] = [...PRESETS, ...PATHOLOGY_PRESETS].filter(
  (p) => packItemCount(p) <= 1500,
);
