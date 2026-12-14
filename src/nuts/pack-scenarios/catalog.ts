import type { Preset } from '../preset.js';
import { HEAVY_PRESETS, PATHOLOGY_PRESETS } from './pathological.js';
import { PRESETS } from './presets/index.js';
import { packItemCount } from './strategies.js';

export const ALL_PRESETS: Preset[] = [...PRESETS, ...PATHOLOGY_PRESETS, ...HEAVY_PRESETS];

/** Presets small enough to render through the React layer. */
export const STORY_PRESETS: Preset[] = [...PRESETS, ...PATHOLOGY_PRESETS].filter(
  (p) => packItemCount(p) <= 1500,
);
