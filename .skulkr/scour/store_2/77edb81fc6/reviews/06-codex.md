## A reorder listener can leave a pin in a container that opted out
- where: src/store/pins.ts:35 (setPinned)
- scenario: Call setPinned(B, 0) in a pin-enabled container ordered [A, B]. A node.reordered listener calls setAllowsPinning(parent, false). The listener finishes with pinning disabled, then setPinned resumes and writes B's pin anyway. Subsequent reorder routing can honor that pin in the opted-out container.
- evidence: read
- severity: medium
- size: function
- cause: pin write uses policy checked before emitting reorder events
- confidence: sure

## A stack arrival overwrites a selection made by its registration listener
- where: src/store/move/settle.ts:207 (showArrival)
- scenario: In a populated stack with show: 'dropped', a node.registered listener for new child B explicitly calls setActiveChild(stack, A) to keep A selected. The listener sees A selected, then the remainder of registration overwrites that explicit selection with B.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: function
- cause: automatic arrival selection runs after the registration event
- confidence: sure

## Moving an unpinned grid child into a new stack loses its cell
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: A grid parent contains A, B and C in that order, and A has placement.cell { col: 2, row: 0 }. Stack a panel from another parent onto A. The wrapper copies the cell, then reorderInParent moves the wrapper from the appended index to zero and clears that cell. The wrapper flows instead of taking A's cell. The equivalent pinned path and splitInto both retain the cell.
- evidence: read
- severity: medium
- size: line
- cause: the initial wrapper reorder releases its inherited cell
- confidence: sure

## A newly applied move lock leaves a half-built stack or split
- where: src/store/wrap.ts:163 (stackNodes), src/store/wrap.ts:232 (splitInto)
- scenario: A transaction.begin listener sets lock.move on the source pane when a wrap starts. The lock preflight ran before the event. The operation registers and shows the group and, with the usual target-first order, moves the target into it. The source move then throws LockedError, leaving the target in a one-child group.
- evidence: read
- severity: medium
- size: function
- cause: the new-wrapper paths do not revalidate after transaction.begin
- confidence: sure

## Wrapping a container with its own child can open the wrong tab
- where: src/store/wrap.ts:181 (stackNodes)
- scenario: A regular strip group B contains panel A. Call stackNodes(A, B, { id: newStack, config: { show: 'dropped' } }). This builds a stack with B first and A second and seeds activeId with A. To keep B available, the wrapper moves A in first, then B. The arrival hook activates B last, so the new stack opens the target container instead of the dragged panel A.
- evidence: read
- severity: medium
- size: line
- cause: internal fill order overrides initial activeId
- confidence: sure

## Unsplit can dissolve a group after its transaction listener locks it
- where: src/store/store.ts:612 (unsplit)
- scenario: A transaction.begin listener responds to 'unsplit' by setting lock.destroy on the group. unsplit validates before emitting transaction.begin and then suspends locks inside the callback. It lifts the children and destroys the now-locked group, while unregisterNode rechecks a lock added at the same point and refuses.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: permissions are checked before a synchronous observer can change them
- confidence: sure

## Restoring a committed turn angle emits a spurious settled change
- where: src/store/patches.ts:113 (setHints)
- scenario: Start at turn 0, animate to 90, and tick to 45. Call setHints(id, { turn: 0, order: 1 }) to cancel and change the layout order. The event reports turn 45 → 0 alongside order even though the committed turn remained 0. The animation path expressly omits frame changes from this event, so a listener recording settled field changes should only receive order here.
- evidence: read
- severity: low
- size: line
- cause: frame-relative turn diff survives when the committed angle is unchanged
- confidence: sure

## Flushing in a turn completion listener can leave the old angle published
- where: src/store/turn.ts:103 (commitTurn)
- scenario: On a throttled store, advance a turn to 45 degrees and flush that frame. When it completes at 90, a node.hintsChanged listener calls flushNow to synchronize rendering. The final angle is already in truth but has not been marked dirty, so the listener still reads 45 through getNode after flushNow returns. The final value queues only after the listener returns.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: commit announces the final angle before queuing it for publication
- confidence: sure

## Throttled pin moves can publish an order that contradicts the published pin
- where: src/store/pins.ts:56 (changePin)
- scenario: On a store with stagger.batch set to 1, flush a container ordered [A, B] with B pinned at 1. Call setPinned(B, 0). The parent and B are marked independently, so the first wave can publish [B, A] while B's published placement still says pinned: 1. A subscriber reading the published tree sees B at a slot it is supposed to hold elsewhere until the next wave.
- evidence: read
- severity: medium
- fix: src/store/move/reorder.ts, src/store/move/settle.ts
- size: function
- cause: order updates and their dependent pin updates are not linked for publication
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
