## Stacking a tab onto a grid child discards the grid cell the stack should inherit
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: Stack a pane onto an unpinned child assigned to a specific grid cell, with a following sibling in the target grid. The new stack is appended with the target's placement, then the reorder to the target's index deletes its cell. The stack flows into an automatic cell instead of occupying the target's assigned cell.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: wrapper reorder uses the ordinary cell-clearing path
- confidence: sure

## Suspending locks for a move can destroy an unrelated destroy-locked group
- where: src/store/move/settle.ts:111 (prune)
- scenario: Put one child in an autoPrune group with lock.destroy, then use withLocksSuspended to move that child out past its move lock. The now-empty group is destroyed too. Automatic unsplit checks raw locks so that the initiating operation's bypass cannot grant that side effect, but automatic prune relies on unregisterNode's suspended lock check.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: automatic prune uses the initiating operation's lock suspension
- confidence: sure

## A reorder listener can leave a pin in a container that opted out of pinning
- where: src/store/pins.ts:38 (setPinned)
- scenario: Call setPinned(B, 0) on an unpinned second child. In the synchronous node.reordered event, call setAllowsPinning(parent, false). The opt-out succeeds, then setPinned writes pinned: 0 anyway. The resulting record violates the container's policy, and subsequent pin routing still reads the pin.
- evidence: read
- severity: medium
- fix: src/store/pins.ts
- size: function
- cause: pin policy is checked only before the reorder callback
- confidence: sure

## A lock set at transaction begin leaves a half-built split or stack
- where: src/store/wrap.ts:163 (stackNodes), src/store/wrap.ts:232 (splitInto)
- scenario: Use a transaction.begin listener to set lock.move on the dragged child, as other structural operations' observer tests do for moveNodes. Both new-wrapper paths validate before the event, create and show the wrapper, then the inner move throws. The rejected operation should leave the original tree intact.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: wrapper preflight is stale by the time the transaction body starts
- confidence: sure

## Stacking a descendant with show dropped selects the target instead of the dragged tab
- where: src/store/wrap.ts:182 (stackNodes)
- scenario: Stack a nested pane onto its containing group under a non-stack parent, with config.show set to 'dropped'. Leave another child in the target group and leave autoUnsplit disabled. moveIntoWrapper has to move the nested pane first, then the target group. The target group's arrival overwrites activeId, defeating the explicit selection of the dragged pane.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: per-move arrival selection overrides wrapper selection
- confidence: sure

## The documented consecutive moveNodes run can be split by a held pin
- where: src/store/store.ts:245 (moveNodes)
- scenario: The destination holds an unpinned pane at index 0 and a pinned pane at index 1. Move the unpinned pane and a pane from another parent together into the destination at index 0. They land at indices 0 and 2 because the pin leaves no contiguous space. The public contract promises consecutive slots without documenting this fallback.
- evidence: read
- severity: low
- fix: src/store/store.ts
- size: line
- cause: facade documents only the contiguous case
- confidence: sure

## A throttle pending listener can reverse the reported order of two patch writes
- where: src/store/patches.ts:117 (setHints), src/store/patches.ts:127 (setMeta)
- scenario: In a throttled store with a clean pending queue and turn 0, setHints to 90. A throttle.pending listener reacts by setting the angle to 45. The nested mutation emits 90 → 45 first, then the original emits 0 → 90; a consumer applying the synchronous event deltas ends at 90 while truth is 45. Placement, kind, activity and lock use the same write → mark dirty → emit sequence.
- evidence: read
- severity: medium
- fix: src/store/core.ts, src/store/patches.ts
- size: design
- cause: synchronous pending observers run before the original mutation event
- confidence: sure

## Restoring an inherited slot can write a pin after pinning was disabled
- where: src/store/wrap.ts:436 (restoreWrappedSlot)
- scenario: Put a pinned target first in a grid and stack a pane from another parent onto it. The new wrapper starts at the end and is moved to index 0 by restoreWrappedSlot. A synchronous node.reordered listener disables pinning in the grid. The helper still writes the inherited pin from its pre-event policy snapshot, leaving a pin in the opted-out container.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: reorder events interrupt the slot and pin update
- confidence: sure

## Files read

src/store/move/settle.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 8 findings, files read: 8 -->
