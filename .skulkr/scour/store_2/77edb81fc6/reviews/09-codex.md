## A new stack drops the grid cell it is meant to inherit
- where: src/store/wrap.ts:252 (stackNodes)
- scenario: Stack an external pane onto an unpinned grid child with an explicit cell when the target is earlier than the end of childOrder. The wrapper copies the cell, then its initial reorder clears it. The stack flows into a different cell instead of occupying the target's cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial wrapper reorder releases its inherited cell
- confidence: sure

## Removing a pin can report the change after a listener has already restored it
- where: src/store/pins.ts:71 (unpin)
- scenario: Flush a throttled store, then unpin a child. A throttle.pending listener for that child pins it again at its current index. The nested pinnedChanged reports null → index first, then the outer event reports index → null even though the child is pinned.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin writes announce throttle.pending before their own change event
- confidence: sure

## Unpin bypasses the arrange lock on an empty-string parent ID
- where: src/store/pins.ts:67 (unpin)
- scenario: Use asNodeId('') for a root container, pin a child, then lock the root's arrange axis. unpin(child) releases the pin without force, while setPinned on the same child honors the lock. The ID constructor accepts any plain string.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parent presence checked by truthiness
- confidence: sure

## A pin-change observer can leave later pins pointing at the wrong slots
- where: src/store/move/settle.ts:169 (clampPins)
- scenario: Start with [A,B,C,D] and pins A@0, B@1, C@2. Set child order to [C,B,A,D]. In C's pinnedChanged listener, reorder unpinned D to index 2. The nested reorder sees C and A both claiming 0 and puts A last. The outer clamp stops because the order changed, leaving A's stored pin at 0 instead of 3.
- evidence: read
- severity: medium
- fix: src/store/pins.ts
- size: function
- cause: pin repair emits observers between dependent writes
- confidence: sure

## A move observer can hide an arrival and still have it replace the active tab
- where: src/store/move/settle.ts:233 (showArrival)
- scenario: Move a tab into a stack with show: 'dropped' and an existing active tab. A node.moved listener hides the incoming tab. The arrival hook then overwrites activeId with the hidden tab, so layout can fall back to a different visible tab and showing the arrival later selects it unexpectedly.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hidden arrival check applies only to registration
- confidence: sure

## A destruction observer can schedule a turn that rotates a replacement node
- where: src/store/turn.ts:41 (turnTo)
- scenario: In a node.transitioned listener for destruction, schedule a timed turn for that ID. Teardown has already deleted the old turn but still exposes the destroyed record. Re-register a new node with the same ID before ticking. The queued turn writes its frames and final angle to the new node.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: pending turns are keyed by ID and can be enrolled after teardown cleanup
- confidence: sure

## Explicit unsplit can throw after its survivor is removed by a reorder observer
- where: src/store/store.ts:633 (unsplit)
- scenario: Put a pinned group at slot 0 beside a sibling, and pin its only child inside it. Explicitly unsplit the group. Removing the group preserves the survivor's temporary pin at slot 1, so restoring slot 0 emits node.reordered. A listener unregistering the survivor succeeds because the public unsplit has no encompassing structural guard. The subsequent placement patch throws for the missing survivor after the group has already been dissolved.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: structural guard ends before replacement-slot restoration
- confidence: sure

## Unsplit carries an inner pin into a slot that was unpinned
- where: src/store/wrap.ts:539 (restoreWrappedSlot)
- scenario: In a parent that allows pinning, explicitly unsplit an unpinned group with one child pinned inside the group. Moving the child carries its pin into the outer parent, and restoring the group's slot leaves that pin in place. A later insertion routes around a slot the group never held.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot restoration applies inherited pins but does not clear an inherited absence of pinning
- confidence: sure

## An existing stack can disappear during a move before the active-tab update
- where: src/store/wrap.ts:208 (stackNodes)
- scenario: A nested stack has one tab, an autoPrune group containing the pane being dragged. Call stackNodes to promote that pane into the existing stack while autoUnsplit is disabled. A node.moved listener enables autoUnsplit for the stack. The source tab prunes, the stack unsplits and lifts the pane, then stackNodes throws trying to update the removed stack's config.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: destination coalescing is preflighted but remains enabled during the guarded move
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

<!-- done: 9 findings, files read: 8 -->
