## Cancelling a turn back to its committed angle leaves the container layout on the cancelled frame
- where: src/store/patches.ts:123 (setHints)
- scenario: Lay out a strip child at a committed 10° turn, animate it toward 90°, tick until it is at 50°, and let ContainerHost lay out that frame. Calling setHints(id, { turn: 10 }) writes 10° and cancels the turn. The store emits neither node.hintsChanged nor turn.frame because the committed hint did not change. In the default unthrottled store, ContainerHost has no published-child signal either, so its cached placement can stay at 50° until an unrelated invalidation. Cancelling should redraw at 10° without making a history entry.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: line
- cause: render frame change suppressed with the history event
- confidence: sure

## Stacking into an existing stack replaces the selected tab with a tab the move just hid
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: An existing stack shows its second tab B, with A first. A host uses a node.moved listener to hide an incoming tab C. Call stackNodes(C, B, options). The move's normal arrival handling respects the listener's hide, then stackNodes writes activeId: C anyway. The stack cannot display C and falls back to A, switching away from B although the incoming tab cannot be shown.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: unconditional active-tab write after the move
- confidence: sure

## A destroyed node can take selection in a stack configured to show arrivals
- where: src/store/move/settle.ts:218 (showArrival)
- scenario: A stack with show: 'dropped' shows its second visible tab B. Move a pane into it and have a node.moved listener call the pane's lifecycle.send('destroy'), which leaves the node registered. The arrival check excludes only 'hidden', so it selects the destroyed pane and the stack falls back to its first visible tab A. An arrival destroyed before selection should leave B selected just as a hidden arrival does.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: line
- cause: destroyed lifecycle omitted from arrival eligibility
- confidence: sure

## Stacking can throw after a move observer enables automatic dissolution
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: Under a root, let stack S contain just an autoPrune group G, which contains pane A. Start with autoUnsplit off on S and call stackNodes(A, G, options). In node.moved for A, enable autoUnsplit on S. The initial checks allow the move, removing A prunes G, and settling S now dissolves it and lifts A to the root. The final config write to S throws after all those mutations. The operation should keep its destination through settlement so it can finish activating A.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/store/options.ts
- size: function
- cause: destination guard checks before observers can change coalescing policy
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

<!-- done: 4 findings, files read: 8 -->
