import type { Preset } from '../../preset.js';
import { DOCKVIEW_PRESET } from './dockview.js';
import { EMACS_PRESET } from './emacs.js';
import { GOLDEN_PRESET, GOLDEN_V1_PRESET } from './golden-layout.js';
import { I3_PRESET } from './i3.js';
import { TRADING_DESK_PRESET } from './trading-desk.js';

export const PRESETS: Preset[] = [
  I3_PRESET,
  GOLDEN_PRESET,
  GOLDEN_V1_PRESET,
  DOCKVIEW_PRESET,
  EMACS_PRESET,
  TRADING_DESK_PRESET,
];
