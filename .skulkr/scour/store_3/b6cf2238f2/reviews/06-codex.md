## Stacking onto an unpinned grid tile drops the tile's explicit cell
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: In a grid with at least two children, assign the target cell { col: 2, row: 0 } and stack a panel from another parent onto it. The wrapper copies the target's placement, then reorders from the end of the grid into the target's index, clearing the copied cell. The wrapper flows into a free cell instead of occupying the target's explicit cell. The split path requests cell preservation for this same reorder.
- evidence: read
- severity: medium
- fix: src/store.stack.test.ts
- size: line
- cause: reorder clears inherited grid cell
- confidence: sure

## A listener can leave a half-built wrapper after validation passes
- where: src/store/wrap.ts:163 (stackNodes), src/store/wrap.ts:232 (splitInto)
- scenario: Subscribe to transaction.begin and set the source's move lock when a new stack or split begins. Validation has already passed. The wrapper is registered and shown, then the source move throws LockedError. The visible wrapper stays behind, and depending on the edge the onto pane may already have moved. Both operations should reject before creating the wrapper when the source can no longer move. The same gap exists after registration if a node.registered listener locks the source.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/store/core.ts, src/store.stack.test.ts, src/store.split-into.test.ts
- size: design
- cause: preflight crosses synchronous observer boundaries
- confidence: sure

## A descendant source can land on the wrong edge of a split
- where: src/store/wrap.ts:281 (moveIntoWrapper)
- scenario: Pin a pane as the first child of a regular container and split that pane onto the container with edge 'end'. The descendant source moves into the wrapper first, carrying its pin to index 0. The target is then inserted at 0 but routed around the source pin to index 1. Clearing the pins after both moves leaves the source first, so the pane appears at the start edge.
- evidence: read
- severity: medium
- fix: src/store.split-into.test.ts
- size: function
- cause: outgoing pin remains active during second insertion
- confidence: sure

## Reentrant ticks can combine two completed turns into one undo step
- where: src/store/turn.ts:90 (commitTurn)
- scenario: Start linear turns A (100 ms) and B (200 ms) and establish their epoch with tick(0). In A's node.hintsChanged completion listener, advance the caller clock with tick(200), as supported by the reentrant tick path. Call tick(100). B commits while A's transaction is still open, so history's settled snapshot at transaction.end includes both completed angles. Undo restores both cards in one step, whereas independently completing the same two turns produces separate undo steps.
- evidence: read
- severity: low
- fix: src/turn.store.test.ts
- size: design
- cause: reentrant completion shares the outer turn transaction
- confidence: sure

## A new stack can select the onto pane instead of the pane being stacked
- where: src/store/wrap.ts:174 (stackNodes), src/store/wrap.ts:281 (moveIntoWrapper)
- scenario: Stack a visible pane onto its own non-pruning container with config { show: 'dropped' }. The new stack starts with activeId set to the source. To keep the target subtree intact, the source moves first and the onto container moves second. The second move's arrival hook overwrites activeId with the onto container. The resulting stack shows the old container and withholds the pane just dropped, although the same configuration selects the source when stacking onto a sibling.
- evidence: read
- severity: low
- fix: src/store.stack.test.ts
- size: line
- cause: internal move order overrides the requested active tab
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 5 findings, files read: 3 -->
