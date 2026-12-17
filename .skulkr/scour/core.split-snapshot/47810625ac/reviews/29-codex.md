## The seam benchmark measures a drag that cannot resize anything
- where: src/store.bench.ts:34 (build)
- scenario: The seam workload uses a neighbor-resize strip with no fill, default item size, or pane sizing hints. Both panes at the first seam begin at 0px. Neighbor resizing preserves their combined extent, so both +1px and -1px clamp to 0 and dispatch returns without a placement write. The timing therefore excludes the placement transaction it is intended to measure.
- evidence: read
- severity: medium
- fix: src/store.bench.ts
- size: line
- cause: zero-width neighbor panes in the benchmark fixture
- confidence: sure

## A wrapped turned pane loses its cross-axis slot
- where: src/split-fit.ts:34 (replacementSizingHints)
- scenario: In a horizontal strip with crossAlign 'center' and a 300px cross extent, give a pane preferredSize 200×100 and turn 90, with no aspect hint. The strip uses the turned preferred box and centers a 100×200 slot. Split that pane vertically. The group's preferred size is correctly 100×200, but it has neither turn nor aspect, so the parent stretches its slot to 100×300. With an explicit aspect of 1 the same code instead shrinks the slot to 100×100, even though the turned pane originally took its shape from the preferred box.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: replacement cross-axis shape derived only from the aspect hint
- confidence: sure

## Strict wrap gives collapse policies a parent ID they cannot resolve
- where: src/split.ts:413 (proposedPane)
- scenario: Use a collapsePolicy that holds an empty child at 24px when getNode(parentId) finds a strip parent. Split a visible empty container from a vertical strip into a new horizontal wrapper with a 220px slot and an 80px strict width floor. Preflight supplies the prospective parent ID and config but getNode cannot find the unregistered wrapper, so the policy leaves the pane open and both panes pass. After commit, the same policy sees the wrapper and lays the empty pane out at 24px. Admission should refuse the split, as it does for a policy returning the same extent from the prospective parent descriptor.
- evidence: read
- severity: medium
- fix: src/split.ts, src/collapse.ts
- size: function
- cause: prospective parent descriptor paired with a live-only record lookup
- confidence: sure

## Wrapping a turned pane applies rotation to a shelf slot
- where: src/split-fit.ts:32 (replacementSizingHints)
- scenario: A shelf packs a visible child with preferredSize 200×100 and turn 90 into a 200×100 slot, because shelf ignores turns. Split that child under the shelf. The helper gives the replacement group a preferred size of 100×200, so the shelf now packs a taller, narrower slot and may move its neighbors to a different row. The inner strip can honor the child's turn while the replacement keeps the outer slot's original dimensions.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts, src/store/wrap.ts, src/layout-node-adapter.ts
- size: function
- cause: unconditional rotation of the replacement's outer preferred size
- confidence: sure

## Files read
src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts

<!-- done: 4 findings, files read: 5 -->
