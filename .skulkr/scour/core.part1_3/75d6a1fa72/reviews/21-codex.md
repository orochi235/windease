## Refreshing an equivalent offer from a gesture subscriber can exhaust the stack
- where: src/gesture.ts:366 (Gesture.notify)
- scenario: A host subscribes to keep the armed editor target's measured geometry current and offers a fresh object for the same editor from its subscriber, with `same` comparing editor IDs. Even when the measured values and announcement stay identical, each copy is published and synchronously calls the same subscriber again. One offer recurses until stack exhaustion instead of completing a bounded notification pass.
- evidence: read
- severity: low
- fix: src/gesture.ts
- size: function
- cause: reentrant publication delivers recursively without a response limit
- confidence: sure

## A type-only pointer session can commit on the next press after a missed release
- where: src/gesture-dom.ts:344 (startPointerSession.onPress)
- scenario: A custom drag grip calls `DragController.tryBegin(id, { pointerType: 'mouse' })`, which starts a type-only pointer session. If the initial release happens outside the window without capture, and the first matching event back inside is a primary mouse press, the session ignores the new press. Its next mouseup then commits the original drag using the unrelated click. A matching primary press should invalidate the stale session.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: line
- cause: new-primary detection is gated on a known pointer ID
- confidence: sure

## A reused machine can deliver one store transition twice after replacement
- where: src/fsm.ts:198 (Machine.advance)
- scenario: In one `store.transact`, unregister a focused panel, register a fresh panel with the same ID and the old panel's now-blurred focus machine, show it, then focus it. The old attachment stays installed until commit so it can survive rollback. Both old and new observer closures match the replacement's focus machine, and `advance` calls both. One focus transition queues two `node.transitioned` events, with the public machine notification queued between them. Only the current attachment should observe it.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/focus/focus.ts, src/store/move/transit.ts
- size: function
- cause: deferred detachment leaves two observers eligible for one machine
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
