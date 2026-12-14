## Splitting onto the last pinned sibling throws after creating the split
- where: src/store.ts:2124 (splitInto)
- scenario: In a parent with order [A, B], pin B at 1 and split A onto B. Both panes move into the new group, leaving the group as the parent's only child. Restoring pin 1 throws PinIndexError after the group and both moves have already been committed. The group should inherit a pin at its remaining slot.
- evidence: read
- severity: high
- fix: src/store.split-into.test.ts
- size: function
- cause: old pin index reused after sibling removal shrinks the parent
- confidence: sure

## Moving an unfocused sibling clears the parent's remembered focused child
- where: src/store.ts:863 (settle)
- scenario: Focus A under P, then move sibling B from P to Q. P still contains focused A, but its lastFocusedId is cleared. The parent should keep A as its remembered child for later focus restoration.
- evidence: read
- severity: medium
- fix: src/focus/memory.test.ts
- size: function
- cause: source focus memory cleared without checking whether focus moved
- confidence: sure

## Splitting into a grid slot discards the target's explicit cell
- where: src/store.ts:2108 (splitInto)
- scenario: Split a pane onto B, which has placement.cell { col: 2, row: 1 } in a grid. The new strip initially inherits the cell, but the store reorders the strip from its appended index and releases the cell before either pane moves. The grid auto-places the strip instead of leaving it in B's cell.
- evidence: read
- severity: medium
- fix: src/store.split-into.test.ts
- size: function
- cause: internal positioning uses the user reorder path that clears grid cells
- confidence: sure

## Stacking into a grid slot discards the target's explicit cell
- where: src/store.ts:2015 (stackNodes)
- scenario: Stack an external pane onto B at an explicit cell in a grid, with an unpinned sibling after B. The new stack inherits B's cell, but moving the stack from the appended slot to B's index clears it. The grid auto-places the stack instead of leaving it in B's cell.
- evidence: read
- severity: medium
- fix: src/store.stack.test.ts
- size: function
- cause: internal positioning uses the user reorder path that clears grid cells
- confidence: sure

## A stack can take the slot of a different pinned sibling
- where: src/store.ts:2015 (stackNodes)
- scenario: Parent order is [A, B, C, D], with B pinned at 1 and C pinned at 2. Stack a pane from another parent onto B. The new stack is routed around both occupied pins and then B is removed, leaving [A, C, stack, D] with the pins swapped. The stack should take B's slot, with C still at 2.
- evidence: read
- severity: medium
- fix: src/store.stack.test.ts
- size: function
- cause: new stack is inserted around the pin it is supposed to replace
- confidence: sure

## Splitting a pinned target can move another pinned sibling out of its slot
- where: src/store.ts:2124 (splitInto)
- scenario: Parent order is [A, B, C, D], with B pinned at 1 and C pinned at 2. Split a pane from another parent onto B. The temporary strip is routed to slot 3, then removing B shifts and re-pins C at 1. The final setPinned call routes the strip around C's new pin and leaves [A, C, strip, D]. Replacing B should leave C's pin at 2.
- evidence: read
- severity: medium
- fix: src/store.split-into.test.ts
- size: function
- cause: sibling pins clamped before the replacement slot is finalized
- confidence: sure

## Strict split validation can check a different axis from the installed strip
- where: src/store.ts:2084 (splitInto)
- scenario: Call splitInto with axis 'x', config { axis: 'y' }, strict size { w: 300, h: 100 }, and two panes with minSize { w: 100, h: 70 }. The horizontal check succeeds, but the installed config uses 'y', where the panes need 140px. The operation should validate the effective axis or reject a config that overrides the explicit axis.
- evidence: read
- severity: medium
- fix: src/store.split-into.test.ts
- size: design
- cause: config axis overrides the axis used in preflight
- confidence: sure

## A focus event handler can leave two focus machines focused
- where: src/store.ts:1807 (#focusInner)
- scenario: With A focused, call focusNode(B). A synchronous node.transitioned handler reacts to B becoming focused by calling focusNode(C) to redirect focus. The nested call still reads focusedIdTruth as A and blurs A again. B and C both end up focused, and the outer call changes focusedIdTruth back to B. The redirect should leave C as the sole focused node.
- evidence: read
- severity: high
- fix: src/store.test.ts
- size: function
- cause: focus transition emitted before the focused id commits
- confidence: sure

## A turn retargeted by its completion event is dropped
- where: src/store.ts:1211 (tick)
- scenario: Use a node.hintsChanged listener to queue a return turn when the angle reaches 90 degrees. On the completion frame setHints emits synchronously, and turnTo replaces the current turn with the return turn. The original tick then deletes that replacement and reports no active turn. The return turn should run.
- evidence: read
- severity: medium
- fix: src/turn.store.test.ts
- size: function
- cause: completion removes a turn by id after synchronous listeners can replace it
- confidence: sure

## One throwing subscriber can strand throttled changes
- where: src/store.ts:204 (Store constructor)
- scenario: In a throttled store, hide a node with lifecycle dwell while another node has an eligible change. A subscriber throws during the mixed flush. Later subscribers miss the eligible change, and Publisher.flush exits before scheduling the withheld node's next wave. The hidden node can remain published as visible indefinitely if there are no more mutations.
- evidence: read
- severity: medium
- fix: src/throttle.ts
- size: function
- cause: subscriber exceptions escape the publish callback
- confidence: sure

## Moving a remembered pane after it blurs leaves a stale focus memory
- where: src/store.ts:861 (settle)
- scenario: Focus A under P, focus a pane in another root, then move A out of P. P still records A as lastFocusedId even though A is no longer in its subtree. The guide promises to clear the remembered id on reparenting.
- evidence: read
- severity: medium
- fix: src/focus/memory.test.ts
- size: function
- cause: move cleanup only considers the currently focused id
- confidence: sure

## Unregistering a node leaves its lifecycle machine live
- where: src/store.ts:479 (detachAndRemove)
- scenario: Retain a shown node's lifecycle machine or subscribe to it, then unregister the node or its ancestor. The machine remains visible and accepts a subsequent hide, though the lifecycle guide says unregister takes it to terminal destroyed. The same applies to retained descendant machines after a cascade.
- evidence: read
- severity: medium
- fix: src/store.test.ts
- size: function
- cause: records are deleted without the destroy transition
- confidence: sure

## The documented store.on event subscription API is missing
- where: src/store.ts:42 (StoreEvents)
- scenario: Follow the event API comment and the in-place hydration guide by calling store.on('node.moved', handler). The call fails type checking because Store exposes the emitter as store.events and has no on method. The public instructions should use store.events.on or the advertised method should exist.
- evidence: read
- severity: low
- fix: src/guide/09-03-hydrating-in-place.stories.mdx
- size: line
- cause: event subscription documentation names a missing convenience method
- confidence: sure

## Structural moves publish child membership before a dwelling parent publishes its order
- where: src/store.ts:550 (moveNode)
- scenario: With lifecycle dwell enabled, start showing a hidden destination and move A into it before the dwell expires. A's new membership bypasses dwell, but the destination's new childOrder inherits its pending lifecycle dwell and can remain stale. The published tree temporarily names the destination as A's parent without listing A as its child. The same issue affects moveNodes, and removal from a dwelling parent can leave a stale child id there.
- evidence: read
- severity: medium
- fix: src/throttle.test.ts
- size: function
- cause: structural bypass applies to the moved or removed record but omits affected parent records
- confidence: sure

## Overlapping turns are recorded as a single undo step
- where: src/store.ts:1178 (turnTo)
- scenario: Wire HistoryController to the transaction events as documented, start an animated turn on card A, then start one on card B before A finishes. The second begin nests inside the first, and history commits only after both ends, so one undo reverses both user actions. Each turn is documented to record one undo step.
- evidence: read
- severity: medium
- fix: src/history.ts, src/turn.store.test.ts
- size: design
- cause: independent animations share one nesting-based history bracket
- confidence: sure

## Files read

src/store.ts

<!-- done: 15 findings, files read: 1 -->
