export { type ContainerPass, layoutTree, TREE_STRATEGIES } from './layout-tree.js';
export {
  DOCKVIEW_LAYOUT,
  DOCKVIEW_PRESET,
  DOCKVIEW_TAB_HEIGHT,
  type DockviewGridNode,
  type DockviewLayout,
  fromDockview,
} from './presets/dockview.js';
export { EMACS_PRESET, type EmacsSideWindow, emacsFrame } from './presets/emacs.js';
export {
  fromGoldenLayout,
  GOLDEN_IDE_CONFIG,
  GOLDEN_PRESET,
  GOLDEN_V1_CONFIG,
  GOLDEN_V1_PRESET,
  type GoldenConfig,
  type GoldenItem,
} from './presets/golden-layout.js';
export {
  fromI3Layout,
  I3_DEV_WORKSPACE,
  I3_PRESET,
  I3_TITLE_BAR,
  type I3Node,
} from './presets/i3.js';
export { PRESETS } from './presets/index.js';
export { LAPTOP, TRADING_DESK_PRESET } from './presets/trading-desk.js';
