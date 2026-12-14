## Stacking onto a grid cell loses the target's explicit cell
- where: src/store/wrap.ts:170 (stackNodes)
- scenario: Put the unpinned target first in a grid's childOrder and assign it cell { col: 2, row: 1 }. Stack a pane from another parent onto it. The new stack copies the cell, then its reorder from the end to the first index clears the cell. The grid auto-places the stack instead of leaving it in the target's cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper reorder releases copied cell
- confidence: sure

## Stacking onto the zoomed child of a strip loses the zoom
- where: src/store/wrap.ts:171 (stackNodes)
- scenario: A strip with visible panes A and B has zoom set to B. Stack a pane from another parent onto B. B leaves the strip and its zoom still names B, so the strip stops zooming and shows A beside the new stack. The replacement group should take over the zoom, as it does for splitInto.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent zoom reference left on reparented child
- confidence: sure

## Splitting two tabs in one auto-unsplitting stack can throw after moving both
- where: src/store/wrap.ts:255 (splitInto)
- scenario: A non-root autoUnsplit stack contains exactly A and B and has activeId B. Call splitInto(A, B, ...) with an unlocked outer parent. When both panes move into the new wrapper, the old stack is down to that wrapper and auto-unsplits, lifting it and destroying the stack. The final activeId update throws on the deleted stack, after both panes have moved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-move config write assumes parent survived coalescing
- confidence: sure

## Appending to an existing stack can dissolve that stack before activation
- where: src/store/wrap.ts:108 (stackNodes)
- scenario: A non-root autoUnsplit stack contains only target group G. G and its only child H both auto-prune and H contains only the dragged pane A. Call stackNodes(A, G, ...) with no locks. The guard only checks a direct child move. Moving A into the stack prunes H and then G, and the stack auto-unsplits around its sole remaining child A. Updating activeId then throws on the deleted stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coalescing preflight only checks one pruning level
- confidence: sure

## A lock that prevents auto-unsplit still makes wrap preflight refuse the drop
- where: src/store/wrap.ts:298 (wrapKeepsTarget)
- scenario: A root strip R has lock.arrange and contains target group G, which has autoUnsplit and children A and B. Ask the shared wrap check about taking A from G and wrapping it onto G. The check predicts G will dissolve, although coalesceParent would catch the arrange lock on R and leave G alive. Host callers can reproduce the false rejection with splitInto(A, G, { id, axis: 'x', edge: 'start', force: true }); force permits the direct operations while the automatic unsplit still respects R's lock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight omits outer arrange lock
- confidence: sure

## Splitting a zoomed stack tab drops the stack's zoom
- where: src/store/wrap.ts:222 (splitInto)
- scenario: A stack has tabs A and B, with zoom and activeId both set to B. Split a pane from another parent onto B. The wrapper becomes active, but zoom still names the now-nested B. The stack falls back to its regular header and body layout instead of giving the replacement the full box B held.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zoom transfer recognizes strip only
- confidence: sure

## Direct reorder accepts an arrival placement it silently ignores
- where: src/store/store.ts:253 (reorderInParent)
- scenario: Pass { arrivalPlacement: { cell: { col: 1, row: 1 } } } to reorderInParent for a grid child. The call typechecks because reorderInParent takes MoveOptions, but its implementation ignores arrivalPlacement and clears the existing cell if the child changes index. Moving to the same parent with moveNode honors the same option. The direct reorder signature should either reject the option or apply it.
- evidence: read
- severity: low
- fix: src/store/options.ts, src/store/move/reorder.ts
- size: design
- cause: reorder shares the broader move options type
- confidence: sure

## A subscriber that renews its subscription can stall publication indefinitely
- where: src/store/store.ts:85 (Store publisher notify callback)
- scenario: A host binding renews its subscription inside the update callback, calling the current unsubscribe before subscribing the same callback again. On the next publication the live Set iterator visits the fresh wrapper at the end. Every invocation appends a new wrapper, so flushNow never returns and later updates cannot run. A subscription added during a notification should start with the next notification.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: notification iterates a live subscriber set
- confidence: sure

## A backward wall-clock adjustment rewinds a running turn
- where: src/store/turn.ts:52 (tick)
- scenario: A host drives tick with Date.now(), consistent with the method's wall-clock description. A linear 1-second turn is 600 ms in when the system clock is corrected backward by 500 ms. The next tick writes the angle for about 100 ms of progress, moving the pane backward, and the turn takes about 500 ms longer. Animation progress should advance with monotonic time.
- evidence: read
- severity: low
- fix: src/store/store.ts
- size: function
- cause: elapsed progress can decrease between ticks
- confidence: sure

## A registration listener can leave an unfinished wrapper when it applies group locks
- where: src/store/wrap.ts:169 (stackNodes), src/store/wrap.ts:240 (splitInto)
- scenario: A host listens to node.registered and applies lock.arrange to each container it creates, using setLock. A wrap passes preflight, registers and shows its new container, then setAutoUnsplit throws on the lock the listener just applied. The operation leaves a visible empty wrapper beside the original panes. Wrapper setup needs to complete coherently with synchronous registration callbacks.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: wrapper initialization can be interrupted by observer writes
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 10 findings, files read: 3 -->
