## A delayed standalone focus transition can corrupt a re-registered node's focus index
- where: src/fsm.ts:182 (Machine.send)
- scenario: Subscribe to a visible pane's focus machine and unregister the focused pane. In the store's resulting blur listener, send focus to the now-detached machine, register a replacement with that same focus machine, show it, and blur it. The detached focus send waits behind the original blur's reserved delivery. When it runs, it reads the replacement's observers and replays the old focus into the store after the replacement's blur observer has already run. This can leave the store's focused ID pointing to a blurred pane. The deferred send should use the observers attached when it was accepted.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: line
- cause: observer snapshot taken at delivery
- confidence: sure

## A drag started without pointer metadata loses a mouse chord release
- where: src/gesture-dom.ts:352 (startPointerSession)
- scenario: A host calls DragController.tryBegin(sourceId) from a left-button press without passing the optional pointer metadata. The user holds the right button, releases the left, and finally releases the right. The controller's session ignores the left-button release on pointermove because the press is unbound and has no mouseup fallback at line 408. It then cancels on the right-button pointerup. The drop should happen when the left button comes up.
- evidence: read
- severity: low
- fix: src/gesture-dom.ts, src/dnd/DragController.ts
- size: function
- cause: chord release requires pointer metadata
- confidence: sure

## A type-only session can hand a new mouse click to an old release callback
- where: src/gesture-dom.ts:383 (startPointerSession)
- scenario: Follow a press with only pointerType 'mouse', then cancel with Escape and use end(afterRelease) in the cancel callback. If the original mouseup is missed, the next primary mouse pointerdown proves that press ended. The session ignores that down because it is inactive and has no saved pointer ID. It then hands the new click's mouseup to the old callback. The new down should discard the pending release callback.
- evidence: read
- severity: low
- fix: src/gesture-dom.ts
- size: line
- cause: type matching limited to active sessions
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
