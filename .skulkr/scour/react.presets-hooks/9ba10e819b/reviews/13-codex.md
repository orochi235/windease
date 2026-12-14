## Nested turns inflate and shift the rectangles used for directional focus
- where: src/react/focus/usePublishGeometry.ts:226 (usePublishGeometry)
- scenario: A strip places a recursive panel turned 30°, and that panel's own strip places a square child turned −30°. The child's DOM rotations cancel, but the inner strip's placement is already the axis-aligned bounding box of its −30° turn. The hook applies the panel's 30° transform to that enlarged rectangle, publishing a square about 1.87 times the actual width and height. Directional focus compares the inflated rectangle, and a child container can also inherit its incorrect origin when aligning its descendants to the slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounding box transformed after the child's rotation was flattened into its footprint
- confidence: sure

## A pending move can erase the focus rectangle of a pane that React still displays
- where: src/react/focus/usePublishGeometry.ts:224 (usePublishGeometry)
- scenario: In a store with `throttle: { notifyMs: 150 }`, move pane B from one visible strip to another while focus stays on its neighbor A. Before the notification window closes, pressing the arrow toward B refreshes geometry. The old strip still displays B from the published records, but this check reads B's new truth parent and deletes its rect. The destination strip has yet to render B, so directional navigation skips a pane still visible in the published tree.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: truth membership checked against published layout
- confidence: sure

## Removing a second nested renderer can erase the surviving renderer's child geometry
- where: src/react/focus/usePublishGeometry.ts:124 (usePublishGeometry)
- scenario: Render two `Container` views of the same nested container under its placed pane, with the second inside a locally toggled component. The second publisher owns the descendant rects. Toggle it off without changing the store or re-rendering the first view. Cleanup deletes the descendants' rects, and the first publisher only subscribes to its own container's unchanged origin. `useGeometrySource().rectOf(descendant)` returns null until another render or a manual geometry refresh even though the descendant still has a mounted placement.
- evidence: read
- severity: low
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: one registry entry per node with no surviving publisher to restore on cleanup
- confidence: sure

Review scope note. `src/react/presets.tsx` is absent from the frozen commit. Commit `4bf2f1c` split it into modules under `src/react/presets/`. Those modules were consulted only for call-site context.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 3 findings, files read: 4 -->
