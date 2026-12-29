// Splitting a pane and undoing it: the pieces live in src/split/.
export { splitNode, unsplitNode } from './split/apply.js';
export { assertSplitIntoFits, targetWasDrawn } from './split/fit.js';
export { applyStrictFloor, paneLimits, type StrictLimits } from './split/limits.js';
export { resolveMode, type SplitMode, validateSplit } from './split/mode.js';
