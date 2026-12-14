import type { Preset } from '../../preset.js';
import { AMIGA_SCREENS } from './amiga.js';
import { CHROME_150_TABS } from './chrome.js';
import { FANCYZONES } from './fancyzones.js';
import { FIGMA_CANVAS } from './figma.js';
import { GIMP_MULTIWINDOW } from './gimp.js';
import { UNPLUGGED_MONITOR } from './macos-unplugged.js';
import { MACOS9_WINDOWSHADE } from './macos9.js';
import { PHOTOSHOP_PANELS } from './photoshop.js';
import { TWM_ICON_MANAGER } from './twm.js';
import { WIN31_ICONS } from './win31.js';
import { CASCADE_200 } from './xp-cascade.js';

/** Every real-software layout in this folder, in picker order. */
export const PRESETS: Preset[] = [
  MACOS9_WINDOWSHADE,
  WIN31_ICONS,
  GIMP_MULTIWINDOW,
  AMIGA_SCREENS,
  FIGMA_CANVAS,
  UNPLUGGED_MONITOR,
  CASCADE_200,
  CHROME_150_TABS,
  PHOTOSHOP_PANELS,
  FANCYZONES,
  TWM_ICON_MANAGER,
];

export {
  AMIGA_SCREENS,
  CASCADE_200,
  CHROME_150_TABS,
  FANCYZONES,
  FIGMA_CANVAS,
  GIMP_MULTIWINDOW,
  MACOS9_WINDOWSHADE,
  PHOTOSHOP_PANELS,
  TWM_ICON_MANAGER,
  UNPLUGGED_MONITOR,
  WIN31_ICONS,
};
