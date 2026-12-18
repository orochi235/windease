## Registering a cloned node can share a live lifecycle between two nodes
- where: src/fsm.ts:213 (ASSERT_OWNER)
- scenario: Register a visible node, then duplicate its record with a new ID using the typed Node shape and register the copy in the same store. Ownership accepts both because it checks only the store. Unregistering the copy sends destroy to the shared machine, so the original remains registered with a destroyed lifecycle. Registration should refuse reuse across distinct live nodes.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: machine ownership tracks stores without checking node identity
- confidence: sure

## Ending a pointer session after its release listeners are gone retains a callback that cannot fire
- where: src/gesture-dom.ts:322 (startPointerSession.end)
- scenario: A host stops following a press with end(), then calls end(onRelease) from a subsequent cleanup while the mouse is still down. The second call stores the callback and starts a timeout, but the first already removed every release listener. The promised release is missed even when the user lets go immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: late-release arming checks whether release happened without checking whether the session still watches it
- confidence: sure

## A canceled pen gesture misses the primary release while the barrel button stays down
- where: src/gesture-dom.ts:208 (startPointerSession.detach)
- scenario: Start a pen drag through the React pointer adapter, hold the barrel button, and press Escape. The adapter asks end(afterRelease) to suppress the resulting click. When lifting the tip with the barrel button held, the primary release arrives as pointermove. The session has already removed its move listener and installs the mouseup fallback only for mice. It can later mistake the barrel button's pointerup for the abandoned primary release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: late release watches fewer release signals than the active session
- confidence: sure

## Gesture.commit accepts an async callback that can mutate after cancellation
- where: src/gesture.ts:21 (GestureOptions.commit)
- scenario: Supply an async commit callback that awaits a confirmation before patching a pane. It typechecks because Promise is assignable to unknown. release invokes it and throws the synchronous-callback error, ending the gesture as canceled. When confirmation resolves, the callback resumes and patches the pane outside the gesture's undo step. The declared callback type should reject this use before execution.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the commit type does not express its synchronous contract
- confidence: sure

## A pane withheld by a nested strip's capacity can block resizing its outer pane
- where: src/layout-node-adapter.ts:257 (hasLockedStripDescendant)
- scenario: Put two visible children in a nested strip with maxItems: 1 and lock.resize on its second child. The inner strip reports the second child unplaced. The outer projection still finds that child's lock through arrangement.members and marks the whole nested pane resize-locked, disabling a seam that would resize only the first child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arrangement membership is treated as placement
- confidence: sure

## Losing capture inside a shadow root leaves a pointer session active
- where: src/gesture-dom.ts:278 (onLostCapture)
- scenario: A host inside an open shadow root captures a pointer to its grip with the default onLostCapture behavior. Another widget transfers capture while the grip is still connected. At the window listener, the browser retargets lostpointercapture to the shadow host, so the equality check drops the original grip's capture loss and the gesture continues.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture-loss matching uses the retargeted event target
- confidence: sure

## An interruptible gesture can report cancellation after its action commits
- where: src/gesture.ts:250 (Gesture.cancel)
- scenario: An interruptible Gesture commits a store move and a node.moved listener closes the editing surface by calling gesture.cancel. Store listeners run after the move commits, while the commit callback is still on the stack. cancel immediately ends the gesture with onEnd('cancel'), and release returns false even though the move succeeded. The interruption option is intended to let admission stop the write before it happens.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: cancellation remains enabled across the write and its post-commit events
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 7 findings, files read: 13 -->
