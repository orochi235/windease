## Stacking onto an unpinned grid pane loses its assigned cell
- where: src/store/wrap.ts:252 (stackNodes)
- scenario: In a grid, put an unpinned pane first in childOrder but assign it cell { col: 2, row: 0 }, then stack a pane from another container onto it. The wrapper copies the cell at registration, but its reorder clears the cell and the original pane's move clears its copy. The wrapper flows from its order index instead of occupying the assigned cell. The same operation on a pinned target preserves the cell, as does splitInto on an unpinned target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial wrapper reorder uses the ordinary cell-clearing path
- confidence: sure

## An existing stack can dissolve during a successful move and make stackNodes throw
- where: src/store/wrap.ts:207 (stackNodes)
- scenario: A nested stack S has autoUnsplit disabled and contains only an autoPrune group G, whose sole child is A. Call stackNodes(A, G, …). A node.moved listener enables autoUnsplit on S when A lands in S. The precheck has already passed. The move prunes G, then automatically dissolves S and lifts A into S's parent. The ensuing updateContainerConfig(S, …) throws unknown-node after the source has moved and both containers have been removed.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: coalescing eligibility can change after destination validation
- confidence: sure

## Unsplit can publish the survivor before restoring its slot
- where: src/store/store.ts:633 (unsplit)
- scenario: Explicitly unsplit a group that has one child and occupies a fixed grid cell. A node.moved observer calls flushNow to synchronize another view. The inner moveNodes guard defers the flush only until moveNodes returns. The subscriber sees the child lifted into the parent without the group's cell, while the empty group still occupies that cell. The rest of unsplit then removes the group and gives the child the cell, after the requested synchronous publication already ran.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: unsplit has no structural guard spanning the move and replacement
- confidence: sure

## Stacking into an existing stack can move a replacement source
- where: src/store/wrap.ts:205 (stackNodes)
- scenario: Start stacking tab A onto B in an existing stack. A transaction.begin listener handling stackNodes rebuilds A by unregistering and registering a new node with the same ID under its original parent, while leaving B and the stack alone. The destination check passes and moveNode moves the replacement A. The new-wrapper path detects the changed source lifecycle and rejects the operation before moving it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the existing-stack path revalidates destination identity only
- confidence: sure

## Slot restoration emits a stale reorder after a listener changes the order
- where: src/store/wrap.ts:531 (restoreWrappedSlot)
- scenario: Start with siblings [A, B, C], pin A at 0, and stack B onto A as W. Final slot restoration changes [C, W] to [W, C]. In the reorder event for W, a listener calls setChildOrder to put C first. The outer loop then emits C's obsolete move to index 1 even though C is now at index 0. A listener consuming the event sees a destination that disagrees with the live order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reorder notifications continue iterating an order superseded by an observer
- confidence: sure

## Settling a failed easing frame can rewind a newer frame
- where: src/store/turn.ts:76 (tick)
- scenario: Turn a node from 0 to 90 over 100 ms with an ease that returns t except that it throws at t = 0.5. After ticks at 0 and 25, tick at 50. The failure starts a turn transaction to settle at 22.5°. A transaction.begin observer calls tick(75), which applies 67.5°. The outer failure commit still holds the same pending turn object and writes 22.5° over the newer frame before ending the turn.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the tick generation is checked before transaction.begin observers run
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 6 findings, files read: 3 -->
