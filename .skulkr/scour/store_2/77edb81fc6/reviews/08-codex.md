## Wrapping an unpinned grid child in a stack drops its assigned cell
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: In a grid, give an unpinned target pane placement.cell { col: 2, row: 1 } and stack a pane from another container onto it. The new group copies the cell, then its reorder from the appended index releases the cell. The group flows into the grid instead of taking the pane's assigned cell. splitInto preserves the cell on the equivalent reorder.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper reorder uses ordinary cell-release semantics
- confidence: sure

## A new wrap can throw after registering its group when a listener locks a pane
- where: src/store/wrap.ts:181 (stackNodes)
- scenario: An application uses a node.registered listener to lock a pane while its replacement group is being mounted. stackNodes validates the source's move lock before registering the group. The listener can set that lock, and the subsequent move throws after the wrapper is registered and shown and the target may already be inside it. splitInto performs the same sequence. The wrap should either reject before changing the tree or finish with the validated permissions.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: lock preflight runs before callbacks that can change the checked locks
- confidence: sure

## Pinning can write a negative slot after a reorder listener moves the child
- where: src/store/pins.ts:38 (setPinned)
- scenario: Set a pin on A at a different index and use a node.reordered listener to route A to another container. The listener's move completes before setPinned resumes. setPinned searches A's old parent, gets -1, and writes that as a pin into the new membership, where it matches no slot. The pin write should account for the live parent and slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale parent identity after a synchronous reorder event
- confidence: sure

## A pinned descendant reverses an end-edge split
- where: src/store/wrap.ts:280 (moveIntoWrapper)
- scenario: A target group contains a pane pinned at index 0 and another child. Split that pinned pane onto its own group with edge: 'end'. The source enters the wrapper first and holds index 0 there. Inserting the target at 0 routes around that pin, so the pane ends up first. The later unpin leaves the reversed order in place. An end-edge split should put the target first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source pin remains active during wrapper insertion
- confidence: sure

## Automatic pruning can destroy a locked ancestor during unsplit
- where: src/store/move/settle.ts:111 (prune)
- scenario: A non-root container P has autoPrune and lock.destroy. Its sole child G is an unlocked empty group. Unsplit G. The explicit operation is allowed to remove G, but P then becomes empty and prune inherits unsplit's lock suspension. P is destroyed even though the caller never requested its destruction or forced the call. The equivalent automatic unsplit checks raw locks before proceeding.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: automatic prune inherits lock suspension from the initiating edit
- confidence: sure

## Resetting a running turn to its committed angle reports a transient angle as committed
- where: src/store/patches.ts:113 (setHints)
- scenario: Start a turn from 0° to 90°, tick to 45°, then setHints(id, { turn: 0 }). The display returns to 0° as expected, but node.hintsChanged reports 45° → 0°. The intermediate 45° was never committed. An immediate turnTo(id, 0) in the same state restores the display without emitting a committed change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame-angle diff remains when the committed angle is unchanged
- confidence: sure

## Pending observers can reverse patch events relative to the writes they describe
- where: src/store/patches.ts:118 (setHints)
- scenario: In a throttled store, flush a card at turn 0°. Have a throttle.pending listener set its turn to 45° when a direct setHints call changes it to 90°. The listener sees 90° and emits 90° → 45° before the outer call emits 0° → 90°. A consumer replaying the events ends at 90° while the store holds 45°. The other patch setters that publish through replaceNode or replaceMembership before emitting have the same ordering hazard.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: design
- cause: synchronous publication callback runs before the change event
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

<!-- done: 7 findings, files read: 8 -->
