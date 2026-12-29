## Standalone entry callbacks bypass the machine's response limit
- where: src/fsm.ts:202 (Machine.deliver)
- scenario: A standalone two-state machine uses entry callbacks that each send the event for the opposite state. Each send executes the next entry callback immediately, before drain assigns a current transition or checks its response depth. The recursion exhausts the stack instead of stopping with event-loop at the documented response limit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unguarded recursive entry delivery
- confidence: sure

## An idle machine retains unsubscribed callbacks from its last transition
- where: src/fsm.ts:177 (Machine.accept)
- scenario: A long-lived machine transitions while a view is subscribed, then the view unmounts and unsubscribes. If the machine stays in that state, latest still holds the transition and its subscriber snapshot, keeping the detached view's callback and its captures alive indefinitely after delivery.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: subscriber snapshot retained as transition identity
- confidence: sure

## An unrelated machine loop is reported as a successful gesture commit
- where: src/errors.ts:88 (changeStands)
- scenario: A custom Gesture commit first updates a standalone Machine used to validate or prepare a drop, then plans to make the actual drop write. A subscriber ping-pong throws event-loop during the first step. The error has no rollback marker, so Gesture.release calls onEnd('commit') even though the drop write was never reached.
- evidence: read
- severity: medium
- fix: src/fsm.ts, src/gesture.ts, src/store/transaction.ts
- size: design
- cause: inferring commit from the error code and absence of a rollback marker
- confidence: sure

## Native modal drop targets inherit clipping they escape in the browser
- where: src/element-frame.ts:252 (holdingAncestors)
- scenario: Open a native dialog with showModal() inside a small overflow:hidden wrapper and put a drop target in the dialog outside the wrapper's visible rectangle. The dialog is in the top layer, but the ancestor walk treats the wrapper as still clipping and pointInVisibleBox rejects the visible drop target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no top-layer boundary in the ancestor walk
- confidence: sure

## A lost button with an unspecified pointer ID leaves the session active
- where: src/gesture-dom.ts:294 (startPointerSession onMove)
- scenario: Start a session with the supported press shape { pointerType: 'mouse' }. Release the mouse outside the window where its up cannot be observed, then move back into the window with no buttons held. The move matches the session but skips button-loss detection, continuing a drag that should have canceled and torn down.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: button-loss detection gated on a supplied pointer ID
- confidence: sure

## A release callback remains attached while its owner is being told of the release
- where: src/gesture-dom.ts:262 (startPointerSession settle)
- scenario: Use the documented release callback to synchronously forward a pointermove or pointerup to the window. The session's window handlers are still attached until the callback returns, despite the teardown-before-callback contract. The released session processes the forwarded event and can tear down from that nested event instead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: final listener cleanup deferred until after notification
- confidence: sure

## The undo label callback can invalidate release permission before commit
- where: src/gesture.ts:216 (Gesture.release prepare)
- scenario: A custom drag has permits read a store lock and its undo.label callback calls into the host, which takes that lock during release. The lock change leaves Gesture.current untouched. prepare retains the earlier permission result and invokes commit after the lock is taken, even if the label is undefined and the commit relies on Gesture's release check. With a label, the same gap exists on the second prepare inside transact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: permission validation precedes the final host callback
- confidence: sure

## Files read

src/element-frame.ts
src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 7 findings, files read: 6 -->
