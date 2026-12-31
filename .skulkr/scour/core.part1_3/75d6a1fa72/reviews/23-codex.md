## A pointer session with an unspecified pointer misses mouse chord releases
- where: src/gesture-dom.ts:406 (startPointerSession)
- scenario: Start a session with an empty press descriptor, as DragController.followPointer can when tryBegin omits pointer options. Hold primary, add the right button, and release primary while right remains held on a browser that reports the chord release only as mouseup. The session installs no mouseup watcher and, with bound false, also skips the button-state check on moves. It stays active until the final right-button pointerup, which cancels it instead of releasing at the primary button's release point.
- evidence: read
- severity: medium
- size: function
- cause: omitted pointer identity disables mouse chord tracking
- confidence: sure

## A type-only session can mistake the next press's release for a late release
- where: src/gesture-dom.ts:383 (startPointerSession.onPress)
- scenario: A host follows a mouse press with `{ pointerType: 'mouse' }`, ends it early with `end(afterRelease)` to suppress its click, and misses the physical release outside the browser. The user starts another primary mouse press before expiry. The late waiter ignores the new down because the numeric ID is absent and the type-based check requires an active session. It then passes the second press's pointerup to the old callback, which can swallow an unrelated click.
- evidence: read
- severity: medium
- size: line
- cause: new-press detection is narrower during the late wait
- confidence: sure

## Restarting and canceling from state subscribers can exhaust the stack
- where: src/gesture.ts:408 (Gesture.notify)
- scenario: A host subscribes to idle notifications to retry a gesture while its trigger remains held, and another subscriber cancels active gestures when it discovers that their source has disappeared. The first cancellation synchronously notifies idle, the retry synchronously notifies active, and the second subscriber cancels again. These notifications bypass publishArm's response limit. The callbacks can recurse until a stack overflow is caught and traced as a subscriber failure, leaving the final state dependent on where the stack ran out.
- evidence: read
- severity: medium
- size: design
- cause: begin and end publish outside the bounded reentry path
- confidence: sure

## A session without pointer capture leaves shadow-root text selection unguarded
- where: src/gesture-dom.ts:265 (startPointerSession)
- scenario: A custom grip inside a shadow root passes its pointerdown to startPointerSession with default nativeDrag handling and relies on the documented window tracking without calling capture. A non-composed selectstart from the grip stays within the shadow root. The window listener never prevents it, and the library installs the shadow-root guard only inside capture, so dragging can select the grip's text.
- evidence: read
- severity: low
- size: function
- cause: native event suppression depends on an optional capture call
- confidence: sure

## Files read

src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css

<!-- done: 4 findings, files read: 7 -->
