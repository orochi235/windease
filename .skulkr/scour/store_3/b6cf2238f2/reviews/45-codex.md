## Removing the last tab on an assigned page can skip the configured stack fallback
- where: src/store/move/settle.ts:216 (departureSelection)
- scenario: An assigned pager wraps a stack with fallback 'prev' and no activeId. Its order is X, Y, A, with X and Y on page 0 and A alone on the current page 1. Move A out. Page 1 disappears and the surviving candidates are computed on page 0. The old-active lookup then considers X and Y alongside departed A and picks X as the supposedly old active tab, so it skips fallback and displays X. A was the old active tab and Y is its nearest remaining predecessor.
- evidence: read
- severity: medium
- size: function
- cause: old active lookup uses post-departure page membership
- confidence: sure

## Suspending every lock still leaves automatic coalescing blocked by locks
- where: src/store/move/settle.ts:95 (coalesceParent)
- scenario: Put one pane in an autoPrune group with lock.destroy and move it elsewhere inside store.withLocksSuspended. The move succeeds, but the empty group remains because coalesceParent reads the raw lock. The same raw checks leave an autoUnsplit group behind under destroy, dragOut, or grandparent arrange locks. withLocksSuspended promises to bypass every lock guard for the callback, so this should match the unlocked operation.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: raw lock checks ignore store-wide suspension
- confidence: sure

## An unmeasured second host can turn an inherited desktop cascade position into an overlap
- where: src/store/replace-slot.ts:214 (captureRow)
- scenario: Mount a measured desktop ContainerHost displaying three implicitly positioned windows A, B, C in that order, and then mount a second unmeasured host for the same desktop and registry that filters out the group ID G. Split B into G. The slot capture takes the viewport from the measured host but the child filter from the newer unmeasured host. A, B and C are all admitted before the split, but G disappears from the settled layout used to verify the inherited slot. restore writes B's former x/y explicitly to G. The measured host then skips G when counting cascade slots, so C moves onto G's coordinates instead of staying in its own slot.
- evidence: read
- severity: medium
- size: function
- cause: viewport and child filter come from different hosts
- confidence: sure

## Files read

src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts

<!-- done: 3 findings, files read: 8 -->
