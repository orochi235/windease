## A rolled-back controlled resize can discard the previous step's pending answer
- where: src/drag-log.ts:177 (handOff)
- scenario: During a controlled seam drag, let a pane defer its first proposal. On the next step, let that pane's callback run and a second pane's callback throw. The store rolls back the step and the new step log never merges, but handOff already replaced the awaiting scope's owner and pending patch. The earlier successful step can no longer watch its deferred answer, and the failed step can leave a watcher attached to the store.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: handoff bookkeeping survives transaction rollback
- confidence: sure

## Deferred controlled resize offers accumulate throughout a drag
- where: src/drag-log.ts:326 (chain)
- scenario: A placement controller debounces store updates while the user drags. Each distinct proposed width before an update stays in handoffs. With the store still at the starting width, every move scans and copies the previous offers and retains the new one. A long drag with fractional pointer deltas under zoom can keep growing the list and slow subsequent moves even though the controller only plans to apply its latest answer.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: unbounded offer history with linear deduplication per move
- confidence: sure

## Canceling a drag can replace an opaque strategy config with a plain patch
- where: src/drag-log.ts:625 (restoreDrag)
- scenario: A custom strategy uses a config class with an enumerable track width and replaces it with another instance from its resize handler. Canceling computes the original instance as the value to restore, then builds a plain object containing the changed keys. The store treats the current class instance as opaque and replaces it with that partial object, dropping the prototype and any unchanged fields.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: cancellation uses a broader merge-patch guard than the store
- confidence: sure

## An unsplit projection keeps a temporary width that the committed unsplit removes
- where: src/drop-departure.ts:148 (projectPromotion)
- scenario: Split a turned pane in a strip so the wrapper inherits a temporary fixed extent to hold the turned slot. Drag one of the two children away with autoUnsplit enabled. The projected survivor inherits the wrapper's temporary extent, while captureSlot removes the matching temporary request when committing the unsplit. The two layouts can give the surviving pane different sizes.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: projection omits temporary split-request cleanup
- confidence: sure

## A resize lock prevents Escape from undoing a desktop window move
- where: src/drag-log.ts:595 (restoreDrag)
- scenario: Give a desktop pane lock.resize while leaving it movable. Drag its move handle to write a new x or y, then press Escape. The move is allowed, but the restore treats any placement patch on that pane as a resize and leaves the pane at its dragged position. Escape should restore its position because the patch changes no resize key.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation checks the resize lock on ordinary placement keys
- confidence: sure

## An independent height update consumes a pending controlled width report
- where: src/drag-log.ts:125 (watchAnswers)
- scenario: Release a horizontal seam while a controlled pane is deferring its proposed width. Before the owner applies it, let the app set only placement.size.h while preserving w. The watcher sees a change to the top-level size key and settles the offer as stored. The resize report can credit the unrelated height change to the seam, then miss the later width update because the pending watch has already been cleared.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: answer detection matches the placement key without checking the affected axis
- confidence: sure

## Files read

src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts
src/errors.ts
src/events.ts

<!-- done: 6 findings, files read: 5 -->
