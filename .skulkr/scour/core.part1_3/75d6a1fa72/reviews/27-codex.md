## A type-only late release wait can consume the next press's release
- where: src/gesture-dom.ts:383 (startPointerSession.onPress)
- scenario: Follow a mouse press with `{ pointerType: 'mouse' }`, then call `end(afterRelease)` after Escape and miss the original mouseup. A fresh primary mouse pointerdown in the same window proves the original press ended, but it leaves the wait active because the type-based check requires `active`. Releasing the fresh press invokes the old callback with an unrelated release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: new-press detection disabled during a type-only release wait
- confidence: sure

## An unbound pointer session misses a mouse chord release
- where: src/gesture-dom.ts:406 (startPointerSession)
- scenario: Use the optional pointer metadata in reverse and start a controller drag via `tryBegin(id, { cursor })` from a primary press. Hold the right button too, release the primary button while stationary, then release the right button. The primary release can arrive only as a mouseup, but the unbound session installs no mouseup listener and skips chord detection on pointermove. The eventual right-button pointerup cancels the drag instead of dropping it at the primary release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord tracking requires pointer metadata that the controller permits callers to omit
- confidence: sure

## Begin and cancel subscribers can recurse until the call stack overflows
- where: src/gesture.ts:408 (Gesture.notify)
- scenario: A host has one subscriber restart the gesture when idle while the input is still held, and another cancel an active gesture when its source disappears. Remove the source while the input remains held. Cancellation publishes idle synchronously, the restart publishes active synchronously, and the source check cancels again. The cycle bypasses the response limit in `publishArm`, and `tell` can swallow the resulting stack overflow as a subscriber error instead of the gesture reporting a bounded event loop.
- evidence: read
- severity: low
- fix:
- size: design
- cause: begin and end dispatch outside the bounded publication loop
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
