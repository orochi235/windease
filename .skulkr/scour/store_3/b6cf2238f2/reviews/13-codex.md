## Stacking onto an unpinned grid child loses the target cell
- where: src/store/wrap.ts:252 (stackNodes)
- scenario: In a grid, assign the first child a cell at column 2 and leave it unpinned. Stack a child from another parent onto it. The wrapper starts with the assigned cell, but moving it from the appended index to the target index clears the cell, so the resulting stack flows into an available cell instead of occupying column 2.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper reorder clears inherited cell
- confidence: sure

## A flush observer can see an explicit unsplit halfway through
- where: src/store/store.ts:633 (unsplit)
- scenario: Subscribe to a throttled store and request flushNow from a node.moved listener. Explicitly unsplit a one-child group with a grid cell. The inner moveNodes structural guard ends and honors the flush while the empty group is still registered and the lifted child has already lost its cell. The subscriber can render that intermediate tree or react to it before unsplit removes the group and gives the child the inherited cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no structural guard enclosing the full unsplit
- confidence: sure

## Stacking can throw after moving the source and dissolving the destination
- where: src/store/wrap.ts:208 (stackNodes)
- scenario: A nested stack contains one autoPrune group, which in turn contains one panel. Leave autoUnsplit off on the stack, then stack the panel onto the group. A synchronous node.moved listener turns on autoUnsplit on the stack. The move prunes the empty group, then dissolves the stack and lifts the panel to the grandparent. stackNodes continues by writing activeId to the deleted stack and throws after the tree has changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination coalescing depends on policy mutable during the move
- confidence: sure

## A tick from a completion listener folds two cards into one undo step
- where: src/store/turn.ts:117 (commitTurn)
- scenario: Start 100 ms and 200 ms turns on two cards and use the documented transaction-based history integration with settledTurns. From the first card's node.hintsChanged listener call tick(200), as a host can when advancing its animation clock. The second card completes inside the first card's open transaction. The single transaction.end captures both angles, so undo skips the state with only the first card settled.
- evidence: read
- severity: low
- fix: src/store/core.ts
- size: design
- cause: reentrant completion shares the outer turn transaction
- confidence: sure

## A pin-change listener can observe two children claiming the inherited slot
- where: src/store/wrap.ts:542 (restoreWrappedSlot)
- scenario: Start with [source, sibling, target, tail], with target pinned at 2 and tail at 3. Stack source onto target. Removing both panes shrinks tail's pin to 2. The final replacement order puts tail at 1 and the wrapper at 2, then the wrapper's node.pinnedChanged event runs before tail's pin is corrected. A listener reading getPinnedIndex sees both claiming 2 even though the new order is already in truth.
- evidence: read
- severity: low
- fix: src/store/pins.ts
- size: function
- cause: pin event emitted before dependent pins are reconciled
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 5 findings, files read: 3 -->
