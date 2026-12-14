import type { Preset } from '../../preset.js';
import { ACME_PRESETS } from './acme.js';
import { BLENDER_PRESETS } from './blender.js';
import { BLOOMBERG_PRESETS } from './bloomberg.js';
import { EMACS_PRESETS } from './emacs.js';
import { FIREFOX_PRESETS } from './firefox.js';
import { OBSIDIAN_PRESETS } from './obsidian.js';
import { PHOTOSHOP_PRESETS } from './photoshop.js';
import { SLACK_PRESETS } from './slack.js';
import { TMUX_PRESETS } from './tmux.js';
import { VSCODE_PRESETS } from './vscode.js';
import { XCODE_PRESETS } from './xcode.js';

/**
 * Real-software layouts whose containers run `strip`. Viewports are CSS
 * pixels; minimums approximate each product's own where it documents one.
 */
export const PRESETS: Preset[] = [
  ...BLENDER_PRESETS,
  ...BLOOMBERG_PRESETS,
  ...ACME_PRESETS,
  ...VSCODE_PRESETS,
  ...XCODE_PRESETS,
  ...TMUX_PRESETS,
  ...EMACS_PRESETS,
  ...FIREFOX_PRESETS,
  ...OBSIDIAN_PRESETS,
  ...SLACK_PRESETS,
  ...PHOTOSHOP_PRESETS,
];
