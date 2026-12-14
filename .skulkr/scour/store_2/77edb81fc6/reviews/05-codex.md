## New stacks lose the grid cell of the pane they replace
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: Stack a pane from another container onto an unpinned grid pane with placement.cell at column 2, row 1. The new stack copies that placement, then the ordinary reorder from its appended position clears cell. The stack flows into a free cell instead of occupying the target's explicit cell. splitInto preserves the cell on the same replacement path.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: replacement uses the user reorder path
- confidence: sure

## Nesting an emptied auto-pruning group makes batch settlement depend on input order
- where: src/store/move/settle.ts:48 (settle)
- scenario: Put an autoUnsplit group P under a root. P has direct children A and an autoPrune group G containing only B. Move A and B to an unrelated container in one moveNodes call. If P settles first, it lifts empty G into the root and destroys P, then G prunes. If G settles first, G prunes and leaves P empty, so P survives. The batch removes the same panes in either order, and P has no autoPrune policy.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: ancestor coalesces before descendant removals settle
- confidence: sure

## A new stack configured to show drops selects the target pane
- where: src/store/wrap.ts:181 (stackNodes)
- scenario: Stack A onto its containing pane B, outside an existing stack, with config { show: 'dropped' }. The new stack starts with activeId A. The wrapper moves A first to extract it from B, then moves B at index zero. The arrival hook selects B on that last move, hiding the dragged pane A which stackNodes is supposed to select.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: arrival hook overwrites the wrapper's initial selection
- confidence: sure

## A pinned descendant can land on the wrong side of a split
- where: src/store/wrap.ts:281 (moveIntoWrapper)
- scenario: Split a pinned child A onto its containing pane B with edge 'end'. B survives losing A. A moves first, and settlement retains its pin at slot zero in the new strip. Inserting B at zero is routed around that occupied slot. Both panes are subsequently unpinned, leaving [A, B] where [B, A] was requested.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: old pins participate in ordering the wrapper children
- confidence: sure

## Wrap preflight can go stale before the first mutation
- where: src/store/wrap.ts:232 (splitInto)
- scenario: A synchronous transaction.begin listener sets lock.move on the source when a split starts. The locks were checked before the event. splitInto registers, shows and positions the wrapper, then moving the source throws. The failed operation leaves a wrapper and can leave the target already moved. The new-wrapper stackNodes branch has the same stale preflight.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: wrapper validation precedes synchronous transaction observers
- confidence: sure

## Replacing the only pane in an auto-unsplit group destroys its parent
- where: src/store/wrap.ts:281 (moveIntoWrapper)
- scenario: Build a group P with autoUnsplit and one pane B, then split a pane from another container onto B with edge 'end'. Inserting the replacement makes P temporarily hold two children. Moving B into it runs settlement while P holds only the replacement, so P dissolves and the new strip ends up in the grandparent. The original slot replacement should leave P with one child, as it had before the split. The new-stack path can do the same.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/store/move/settle.ts
- size: function
- cause: per-move settlement observes a temporary child count during replacement
- confidence: sure

## Setting an animated hint can emit its changes in reverse order
- where: src/store/patches.ts:117 (setHints)
- scenario: Start with turn 10 in a throttled store. As in the pending-observer scenario in src/turn.store.test.ts, a throttle.pending listener writes a newer angle, here 45. An ordinary setHints call writing 30 marks the record dirty before it emits its hint event. The listener emits 30 → 45 first, then the original call emits 10 → 30. An event consumer ends at 30 while the store is at 45. The turn commit path emits its change before opening this observer window.
- evidence: read
- severity: medium
- fix: src/store/patches.ts, src/store/core.ts
- size: function
- cause: dirty marking invokes synchronous observers before the mutation event
- confidence: sure

## Resetting a running turn with setHints reports an uncommitted animation frame as the old value
- where: src/store/patches.ts:113 (setHints)
- scenario: Start at committed turn 10, animate toward 90 until the rendered angle is 50, and then reset to 10 using setHints. The pending turn is canceled and the frame correctly snaps back, but node.hintsChanged reports 50 → 10. Calling turnTo with 10 and no duration makes the same reset without a committed hint event. Frame angles are transient and the committed angle never changed.
- evidence: read
- severity: low
- fix: src/store/patches.ts
- size: function
- cause: cancellation leaves a frame-relative change when the committed values match
- confidence: sure

## Unsplitting an empty group can auto-prune its destroy-locked parent
- where: src/store/move/settle.ts:111 (prune)
- scenario: P has autoPrune and lock.destroy, and its only child G is an empty, unlocked container. Call unsplit(G) without force. Unsplit removes the empty G inside its internal withLocksSuspended block. The resulting prune inherits that suspension and unregisters P too. The documented destroy lock should leave P in place, and the automatic unsplit branch already checks raw locks to protect such side effects.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/wrap.ts
- size: function
- cause: automatic pruning inherits the initiating operation's lock suspension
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
