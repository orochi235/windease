// Floating and docking a pane: its pieces live in src/tear/.
export { dockNode, prepareDock } from './tear/dock.js';
export { floatNode } from './tear/float.js';
export {
  containerStateFor,
  drawnPlacements,
  floatAncestor,
  floatContext,
  holdMeasured,
  hostedLandStrategy,
  measuredSize,
  naturalSizeFromHosts,
  naturalSizeRevision,
  notifyNaturalSizeChange,
  registerFloatHost,
} from './tear/hosts.js';
export { dockedWrapperHints, dockPlacementFor, dockPreferredSize } from './tear/metadata.js';
export type { FloatInput } from './tear/types.js';
export {
  assertFloatWrapPlacement,
  prepareFloatSlot,
  prepareWrapDock,
  recordedFloatSize,
} from './tear/wrap.js';
