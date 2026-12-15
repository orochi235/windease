## Stacking a grid child drops the cell of the slot it replaces
- where: src/store/wrap.ts:239 (stackNodes)
- scenario: Give a grid child an explicit cell without pinning its order index, then stack another panel onto it. The new group's initial placement copies the cell, but reordering the newly appended group into the target's index clears it. The group flows into an available cell instead of occupying the target's explicit cell. The split wrapper preserves the same cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper initialization uses ordinary reorder
- confidence: sure


## Existing-stack drops can target a replacement mounted during transaction begin
- where: src/store/wrap.ts:169 (stackNodes)
- scenario: A transaction.begin listener replaces the destination stack and its tab with newly constructed nodes using the same IDs, as in a synchronous document reload. If the replacement has the same strategy and tab membership, the second destination check passes and the drop moves the source into the replacement. The new-wrapper branch checks lifecycle identity and rejects the equivalent stale operation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination revalidation checks IDs without node identity
- confidence: sure

## A wrapper registration listener can enable pruning after the target was validated
- where: src/store/wrap.ts:351 (moveIntoWrapper)
- scenario: Split a panel onto its parent group, which initially has autoPrune disabled and contains only that panel. A node.registered listener enables autoPrune on the old group when the new wrapper is registered. The wrapper build moves the panel first and prunes its now-empty target, then throws trying to move that target. The wrapper and first move remain committed. The structural build needs to keep its validated target alive through both moves.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/container.ts
- size: design
- cause: coalescence policy can change during the guarded build
- confidence: sure

## Unsplit can move a pane back after a begin listener docks it elsewhere
- where: src/store/store.ts:611 (Store.unsplit)
- scenario: Call unsplit on a group with two panes. During transaction.begin a listener moves one of those panes to a different surviving container. Unsplit then takes both IDs from its saved child list and moves both to the original group's parent, undoing the listener's move. The other structural entry points guard topology during the operation or revalidate after the begin event.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: unsplit uses a pre-event child list without a structural guard
- confidence: sure

## Turn completion observers cannot flush the angle they were just told was committed
- where: src/store/turn.ts:103 (commitTurn)
- scenario: With notifyMs configured, flush a mid-turn frame, then let the turn finish. A node.hintsChanged listener calls flushNow and reads getNode to measure the final layout. It gets the previously published angle because commitTurn has written truth but has yet to mark the node dirty. The listener should be able to flush and read the committed angle synchronously.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: completion emits before the write is visible to an explicit flush
- confidence: sure

## A reorder can apply a grid cell after the pane has moved to another parent
- where: src/store/store.ts:259 (Store.reorderInParent)
- scenario: On a throttled store with no pending changes, reorder a grid pane with an arrivalPlacement cell. A throttle.pending listener for the parent synchronously moves that pane to a different grid. The standalone reorder has no structural guard, so it resumes and applies its original cell to the pane in the new grid. The cell patch should apply only to the reorder's original membership.
- evidence: read
- severity: medium
- fix: src/store/move/reorder.ts
- size: function
- cause: synchronous observers can change topology before a reorder finishes
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 6 findings, files read: 3 -->
