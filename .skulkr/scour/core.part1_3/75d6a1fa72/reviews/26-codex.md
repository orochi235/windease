## A reused machine can miss its new store's transaction-end boundary
- where: src/fsm.ts:253 (Machine.fulfillReservations)
- scenario: In store A's post-commit blur event for an unregistered pane, reuse its focus machine on a new, visible pane in store B and focus that pane in a labeled transaction. A has removed its ownership but still owes delivery of the blur to the machine subscriber. B marks its focus reservation ready, stops at A's unready reservation, and emits transaction.end and returns. The machine subscriber hears B's focus only once A resumes delivery, so B's machine subscriber runs outside the transaction delivery window that B's other listeners observed.
- evidence: read
- severity: low
- fix: src/store/transaction.ts
- size: design
- cause: per-machine delivery queue spanning independent store delivery sessions
- confidence: sure

## A recent pen release can hide a real mouse chord release
- where: src/gesture-dom.ts:192 (watchMouseUp)
- scenario: On a pen-and-mouse setup, follow a left-mouse press while the right button is also held. A pen lifts its tip while its barrel button remains down, then within 64 ms the mouse releases its left button at the same position while its right button remains down. The pen filter discards the mouseup even if the event explicitly identifies itself as mouse. In the chord fallback this leaves the gesture active after the followed button is up. A later hover move or right-button release cancels it instead of committing at the left-button release.
- evidence: read
- severity: low
- fix: src/gesture-dom.ts
- size: line
- cause: pen heuristic applied to mouse-identified events
- confidence: likely

## Subscribers can recursively restart canceled gestures without reaching the response limit
- where: src/gesture.ts:408 (Gesture.notify)
- scenario: A host subscribes to cancel a newly active gesture if its target is unavailable. A second subscriber retries on idle while the initiating input remains held. Starting while the target is unavailable synchronously cycles begin, active notification, cancel, idle notification, and begin again. These notifications bypass the bounded loop in publishArm, so recursion consumes the stack until a runtime error is reached inside a subscriber and swallowed, instead of stopping with an event-loop error.
- evidence: read
- severity: low
- fix: src/gesture.ts
- size: design
- cause: begin and end notifications bypass the publication loop
- confidence: sure

## Files read
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css

<!-- done: 3 findings, files read: 7 -->
