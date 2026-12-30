## Restarting a gesture from its idle notification can overflow the stack
- where: src/gesture.ts:408 (Gesture.notify)
- scenario: A subscriber begins the next queued gesture when it hears idle, and a second subscriber cancels an active gesture if its source has disappeared. If the queue advances only after a successful start and keeps returning that source, begin and cancel recursively notify each other until the runtime throws a stack overflow. The offer loop's response limit never runs, and the callback error handler can swallow the overflow after only some subscribers heard the final state.
- evidence: read
- severity: low
- fix:
- size: design
- cause: begin and end bypass the bounded publication loop
- confidence: sure

## A type-only late release wait can consume the next mouse click
- where: src/gesture-dom.ts:383 (startPointerSession.onPress)
- scenario: Start a session with the documented type-only press { pointerType: 'mouse' }, stop it with end(afterRelease), and let the mouse up outside the browser so the window misses it. Click again inside the window before the wait expires. The fresh primary mouse pointerdown should invalidate the old wait, as it already does for an ID-bound wait or an active type-only session. Instead the wait ignores the press and calls afterRelease with the new click's pointerup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: new-press detection for a matching pointer type requires an active session
- confidence: sure

## A failed capture transfer removes native event protection from the current grip
- where: src/gesture-dom.ts:422 (startPointerSession.capture)
- scenario: Capture on a grip in a shadow root, then attempt to transfer capture to a replacement element before it is connected. The browser refuses the transfer, so the original grip still has capture. The session has already moved its native-event listeners to the disconnected replacement's root, so a selectstart inside the original shadow tree can start text selection while the drag is still active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: native listener root is switched before capture succeeds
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
