## A machine can announce a newer transition before an older committed transition when its node is removed
- where: src/fsm.ts:207 (Machine.deliver)
- scenario: Focus a pane, keep its focus machine and subscribe, then unregister the pane. From the pane's lifecycle destroy event listener, send focus to the now-detached focus machine. Unregister has already accepted and queued the blur and released machine ownership, but the destroy listener runs before the deferred focus-machine notification. The standalone focus is delivered immediately, so subscribers see focused then blurred even though the machine changed to blurred then focused and ends focused. Notifications should retain acceptance order across ownership changes.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: design
- cause: delivery is sequenced only after its deferred callback runs
- confidence: sure

## A type-only mouse session can commit on a second press after missing the original release
- where: src/gesture-dom.ts:344 (startPointerSession.onPress)
- scenario: Start a public pointer session with `{ pointerType: 'mouse' }`, which is also an allowed input to the controller's pointer tracking. Release outside the document without a window blur or a release delivered to the window, then press the primary mouse button again in the document before moving. The new down proves the old press ended, but the pointerdown handler exits because the session has no ID. Movement with the new button held looks valid, and the new press's up invokes the old session's release. The second down should cancel the original session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new-press detection requires an ID even when the pointer type identifies a new primary mouse press
- confidence: sure

## Backgrounding a page can leave its pointer session active
- where: src/gesture-dom.ts:373 (startPointerSession)
- scenario: Background a browser page during a drag on a platform that reports the document becoming hidden without a window blur or pagehide, then let go while it is backgrounded. The session keeps its listeners and the drag remains active because there is no visibility handler to cancel it when the page becomes hidden.
- evidence: read
- severity: low
- fix:
- size: function
- cause: page teardown only listens for window blur and pagehide
- confidence: likely

## A target can arm successfully and then be rejected by release without any change
- where: src/gesture.ts:205 (Gesture.release)
- scenario: Offer a drop target with no stable ID and use `same` to match only offers that share a defined ID, so newly offered anonymous targets count as changes. `offer` returns true and publishes the target, and no callback replaces it. On release, the code passes that exact offer to `same` against itself and cancels before invoking the allowed commit. The comparator should only be needed to decide whether a replacement offer can stand in for the captured one. Interruptible admission repeats the same check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release and admission use only the offer comparator while offer also recognizes identity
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
