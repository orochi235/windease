## Dropping a placement can erase geometry still owned by another renderer
- where: src/react/focus/usePublishGeometry.ts:261 (usePublishGeometry)
- scenario: Mount two renderers for the same nested container under one GeometryProvider, as in the surviving nested renderer test. Give the renderer mounted last a conditional Container chrome map, then remove that child's chrome handler while keeping both containers mounted. The renderer drops its placement and deletes the child's registry entry. The other renderer stays mounted with the same own origin and receives no snapshot change, so consumers can read a missing rect for its still-rendered child until a later refresh. Removing the duplicate renderer entirely already schedules a recovery refresh, and dropping only its placement needs equivalent recovery.
- evidence: read
- severity: low
- fix: src/react/Container.root-origin.test.tsx
- size: function
- cause: surviving publisher recovery runs only on hook cleanup
- confidence: sure

## A viewport resize can leave placed descendants at their old coordinates
- where: src/react/focus/usePublishGeometry.ts:80 (usePublishGeometry)
- scenario: Render a nested Container with a fixed viewport inside a fixed-size placed pane. Let a CSS media query change the nested box's left border from 0 to 12px while the outer root and the pane's placement stay fixed. The nested absolute children move 12px. The root's window resize handler republishes only its own placements, which are unchanged. The nested hook has no observer that republishes its geometry on resize, so useGeometrySource still returns the old child coordinates until another render or an explicit registry refresh.
- evidence: read
- severity: low
- fix: src/react/Container.root-origin.test.tsx
- size: function
- cause: resize refresh stops at the root's immediate placements
- confidence: sure

The listed `src/react/presets.tsx` is absent at the frozen commit `c687904fc3513dfba9fa4944455c4529a3b35fc1`. Commit `4bf2f1c9` split it into `src/react/presets/`.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 2 findings, files read: 4 -->
