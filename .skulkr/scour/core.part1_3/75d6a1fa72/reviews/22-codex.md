## A queued standalone transition can run observers for a later registration
- where: src/fsm.ts:184 (Machine.send)
- scenario: Subscribe to a focused pane's focus machine, then unregister the pane. In the store's blur-event listener, send focus and then blur on the detached machine and register a fresh visible node with that same focus machine. Both detached sends wait behind the owed blur delivery. When they run, the deferred callbacks look up the current observers and replay the detached transitions through the new store binding. The stale focus observer can take focus from another pane even though the re-registered machine was already blurred. Store observers should only handle transitions accepted under their binding.
- evidence: read
- severity: medium
- size: function
- cause: observer lookup at deferred delivery
- confidence: sure

## A type-only late release wait consumes a new press's release
- where: src/gesture-dom.ts:383 (startPointerSession.onPress)
- scenario: Start a mouse session with `{ pointerType: 'mouse' }` and call `end(afterRelease)` while the button is down. If the original release occurs outside the window and goes unseen, the next primary mouse pointerdown in the window proves it ended. The `active` guard ignores that evidence, so the new click's pointerup invokes the old callback. The wait should stop at the new press.
- evidence: read
- severity: medium
- size: line
- cause: replacement press check excludes late waits
- confidence: sure

## A drag started without pointer metadata misses mouse chord release
- where: src/gesture-dom.ts:406 (startPointerSession)
- scenario: Start a drag through `DragController.tryBegin(sourceId)` from a mouse press, using its optional metadata defaults. Hold the right button as well, then release the left one. The window can report the left release as mouseup or pointermove while the right button remains down. The unbound session installs no mouseup listener and skips the move's button check. It stays active until the right button comes up, then cancels on the wrong button instead of dropping on the left release.
- evidence: read
- severity: medium
- size: function
- cause: chord handling requires pointer metadata
- confidence: sure

## A commit listener can arm a second target after the release has already acted
- where: src/gesture.ts:135 (Gesture.offer)
- scenario: A host uses a gesture to move a pane and refreshes its drop offer from a synchronous `node.moved` listener. Releasing over A commits the move to A. While the move's listeners run, `offer(B)` still succeeds and publishes B to subscribers and `onArm` as the release target, even though the gesture will immediately end as a commit of A and can never act on B. Once an interruptible release admits the write, or a non-interruptible commit starts, later offers should be refused.
- evidence: read
- severity: low
- size: line
- cause: offer ignores the commit phase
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
