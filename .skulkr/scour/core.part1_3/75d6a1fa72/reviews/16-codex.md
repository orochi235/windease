## A new mouse press can leave a type-only session following the old press
- where: src/gesture-dom.ts:344 (startPointerSession.onPress)
- scenario: Start a drag with a press that identifies the mouse by type alone, an input also supported by DragController.tryBegin. If the mouse is released outside an uncaptured session's window and its next event in the window is another mouse pointerdown, onPress returns before checking the new press. The old drag can move or drop on the second press and release. A new primary mouse press should cancel the stale session.
- evidence: read
- severity: medium
- size: line
- cause: new-press detection requires the original pointer ID even when the new primary press matches the known type
- confidence: sure

## Capture can report success when the browser silently declines it
- where: src/gesture-dom.ts:381 (startPointerSession.capture)
- scenario: A host defers capture and calls it from an earlier window capture listener during the tracked pointerup, before the session's own release listener runs. The pointer still exists but has no active buttons, so setPointerCapture can return without granting capture. The session reports true and starts watching the element for capture loss. It should return false when the element does not hold the pending capture.
- evidence: read
- severity: low
- size: line
- cause: successful return from setPointerCapture is treated as proof of capture
- confidence: sure

## An in-flight offer can change the arm while a committed gesture waits for settlement
- where: src/gesture.ts:133 (Gesture.offer)
- scenario: Inside store.transact, begin a gesture armed on A, then offer B. A caller's permits(B) callback calls release() to finish the already-armed A and returns true. With whenTransactionSettles, release commits A and waits without replacing the active state object. The original offer continues and publishes B and onArm(B) after A has already committed. It should refuse B once settlement starts, as a fresh offer during the wait does.
- evidence: read
- severity: medium
- size: function
- cause: offer rechecks state identity after callbacks without rechecking the settlement gate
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
