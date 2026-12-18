import type { Preset } from '../preset.js';
import { HEAVY_PRESETS } from './heavy.js';
import { PATHOLOGY_PRESETS } from './pathological.js';
import { PRESETS } from './presets/index.js';

export const ALL_PRESETS: Preset[] = [...PRESETS, ...PATHOLOGY_PRESETS, ...HEAVY_PRESETS];
