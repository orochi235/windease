## Stacking a grid child can discard the wrapper’s inherited cell
- where: src/store/wrap.ts:167 (stackNodes)
- scenario: In a grid, give the target a fixed cell and leave it unpinned, then stack a pane from another parent onto it. Registration appends the wrapper with the target’s cell, but moving the wrapper to the target’s earlier index uses the ordinary reorder, which clears the cell. The grid puts the stack in flow instead of keeping the target’s cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper insertion uses a cell-clearing reorder
- confidence: sure

## A subscriber that flushes pending work re-enters itself with no changes to publish
- where: src/store/store.ts:549 (flushNow), src/store/store.ts:84 (Store constructor)
- scenario: A subscriber in an imperative binding calls `flushNow()` before reading the published view so it can process every pending update together. The nested flush calls the same subscriber even when the dirty queue is empty. This recurses to a stack overflow and repeats delivery to other subscribers as the calls unwind.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: synchronous flush redelivers subscribers without a re-entry guard
- confidence: sure

## A lock applied when a split opens can leave an empty split group behind
- where: src/store/wrap.ts:222 (splitInto), src/store/wrap.ts:151 (stackNodes)
- scenario: A host handles `transaction.begin` to freeze a pane for a newly opened modal and sets the source pane’s move lock. Both wraps have already checked the lock. They create and show the wrapper before the source move throws. For `splitInto` with `edge: 'start'` the original panes stay put and an empty visible wrapper remains. A failed lock check should leave no wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight precedes synchronous transaction observers
- confidence: sure

## Existing-stack insertion uses a destination the target has already left
- where: src/store/wrap.ts:125 (stackNodes)
- scenario: A `transaction.begin` listener moves the target tab to a second stack while the original stack remains alive. The in-transaction check only asks if the cached stack would dissolve, so the source gets appended and selected in the original stack. The source and target end in different stacks even though `stackNodes` returns successfully.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination recheck omits target membership
- confidence: sure

## Restoring an inherited pin reorders a sibling without a reorder event
- where: src/store/wrap.ts:388 (restoreWrappedSlot)
- scenario: Split Source onto Target in sibling order [Source, A, Target, P], with Target pinned at 2 and P at 3. Their departure clamps P to 2 and leaves order [A, Wrapper, P]. Restoring the inherited pin changes the order to [A, P, Wrapper], but the operation emits that reorder only for Wrapper. A consumer tracking P's rank through reorder events misses the final move to index 1.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reorder events cover only the replacement node
- confidence: sure

## Locked stacks can be rejected even when their destroy lock prevents dissolution
- where: src/store/wrap.ts:316 (stackKeepsDestination)
- scenario: A nested auto-unsplit stack has a destroy lock and one tab, an auto-pruning group containing Source. Run `stackNodes(Source, group, opts)` inside `withLocksSuspended`. The guard sees the destroy lock as suspended and predicts that the stack will disappear when the group prunes. But auto-unsplit deliberately checks the stack’s raw destroy lock, so the stack would survive with Source as its sole tab. The guard refuses the valid insertion.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preflight and automatic unsplit use different destroy-lock reads
- confidence: sure

## Settling a turn can report its final angle after a newer angle has already been written
- where: src/store/turn.ts:77 (commitTurn)
- scenario: In a throttled store, publish the preceding animation frame, then let a turn from 0 to 90 finish while a `throttle.pending` listener reacts to publication of that final frame by setting the hint to 45. The listener's 90-to-45 hint event fires from inside the frame write, then the outer commit reports 0-to-90. A listener mirroring hint events ends at 90 while truth is 45.
- evidence: read
- severity: low
- fix:
- size: function
- cause: committed hint event follows a frame write that calls observers
- confidence: sure

## Reentrant ticks can double-count time for another turn
- where: src/store/turn.ts:49 (tick)
- scenario: Start A and B in that order, with A finishing at 100 ms and B still running. In A's completion listener, advance the store to 200 ms. The nested tick advances B to 200, then the outer tick resumes at B with its stale timestamp of 100 and resets B's clock baseline. A subsequent sample of 210 advances B by 110 ms instead of 10 ms.
- evidence: read
- severity: low
- fix:
- size: function
- cause: outer tick continues applying timestamps after a nested tick
- confidence: sure

## Forced wrapping can be rejected even when the parent’s arrange lock prevents dissolution
- where: src/store/wrap.ts:353 (wrapKeepsTarget)
- scenario: A group with `autoUnsplit` contains Source and one sibling. Its parent has `lock.arrange`. Call `splitInto(Source, group, { id, axis: 'x', edge: 'start', force: true })`. The check predicts the group would dissolve when Source leaves. Automatic unsplit would actually refuse because the parent’s arrange lock still applies to that separate operation. The split could safely proceed with the group and its remaining child intact.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wrap preflight omits the automatic unsplit parent’s arrange guard
- confidence: sure

## Wrapping a zoomed pane can overwrite a new zoom selected during the move
- where: src/store/wrap.ts:274 (transferWrappedSelection)
- scenario: A strip is zoomed to Target. During a split onto Target, a synchronous `node.moved` listener sets the strip’s zoom to another surviving pane. The final selection transfer reads the old config and overwrites that explicit selection with the wrapper ID, so the strip shows the wrong pane when the operation finishes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection transfer ignores a newer live configuration
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 10 findings, files read: 3 -->
