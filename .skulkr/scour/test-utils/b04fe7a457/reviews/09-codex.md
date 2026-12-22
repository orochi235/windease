## An explicit split ID can collide with the automatically allocated source stack
- where: src/test-utils/drop-outcome.ts:28 (planOf)
- scenario: Preview a split whose destination has `drop.wrap` enabled for the source. Give the split the explicit ID `stack-1`, leave the source wrapper ID unspecified, and start with no node named `stack-1`. Both makers return `stack-1`, so the trial and commit helpers attempt to create two nodes with the same ID and refuse a valid drop. The handwritten preview path skips the explicit split ID when allocating the source stack.
- evidence: read
- severity: low
- fix: src/test-utils/drop-outcome.ts
- size: function
- cause: independent wrapper ID allocation
- confidence: sure

## A resize-locked proposal throws in direct dispatch but is refused by the host
- where: src/test-utils/dispatch-strategy-affordance.ts:76 (dispatch)
- scenario: Drive a seam whose `affects` lists its direct panes and whose strategy also proposes a holding size for an indirectly affected, resize-locked pane. If that size differs from the pane's rendered extent, the helper reaches `assertPlacementPatch` without force and throws a lock error. The host rejects the entire proposal without throwing, leaving placement unchanged. A fixture using direct dispatch therefore cannot assert the same refusal behavior as a hosted gesture.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.ts
- size: line
- cause: missing refusal before placement validation
- confidence: sure

## The bounded packing contract accepts placements that change an item's shape
- where: src/test-utils/pack-contract.ts:246 (describePackContract)
- scenario: A shelf packer regression trims one normally placed box by one pixel in a constrained bin with unplaced items. The box still lies inside the bin, the gaps still hold, and the same IDs are placed or unplaced. The bounded contract passes even though shelf promises the item's original size with rotation disabled. The shape checks use other inputs or modes, and the comparison against default layout uses a bin where all items fit.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: missing shape assertion in the constrained bin
- confidence: sure

## Files read
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts
<!-- done: 3 findings, files read: 7 -->
