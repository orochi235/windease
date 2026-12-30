## Keyboard moves reject panes that directional navigation can reach using current geometry
- where: src/move.ts:195 (resolveMove)
- scenario: A headless host draws a strip without attaching a ContainerHost or publishing a viewport, and supplies current GeometrySource rectangles with isCollapsed returning false for a pane it draws open. A collapse policy would hold that pane at a small extent in the store-only projection. Directional navigation can use the supplied geometry to settle the unmeasured strip's collapse answer, but resolveMove checks the source and target through the store-only projection, which rejects the same pane as collapsed. The Shift-arrow should use the documented geometry answer used by the arrow for that same arrangement.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: visibility recheck drops the geometry fallback
- confidence: likely

## Updating a cyclic inner option bag overflows the stack
- where: src/reconcile.ts:444 (configPatch)
- scenario: A custom strategy declares { inner: options }, where the plain options object has width: 100 and its inner property points back to itself. Register with that config and reconcile a freshly built equivalent graph with width: 200. The comparison detects the changed width, so configPatch follows inner recursively. Each level has the same unequal old and new objects and re-enters the merge until it throws. Rebuilt cyclic config values already have reconciliation coverage under an ordinary option key, and the same update should complete under inner.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: recursive option group merge has no cycle guard
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts

<!-- done: 2 findings, files read: 8 -->
