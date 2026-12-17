## Disabling pinning loses a pin-clear notification when the child moves
- where: src/store/container.ts:414 (setAllowsPinning)
- scenario: Disable pinning on a parent with a pinned child. In the allowsPinningChanged listener, move that child into a second container. Its pin is already gone when moveNode runs, so the move has no pin change to report. The original setter then skips the pin-clear event because the parent changed. A listener tracking that surviving child's pin never learns that the held slot was released.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred pin reporting checks the original parent
- confidence: sure

## A focus transaction started during a machine blur callback can report transitions out of order
- where: src/store/core.ts:238 (transact)
- scenario: Focus A, then send focus to B through its exposed focus machine. A's machine blur subscriber calls store.transact(() => store.focusNode(C)). B's adopted focus and A's blur are queued, and the queue has yet to start draining. The transaction detaches that queue and emits B's blur and C's focus before restoring it. Store event consumers see B blur before B focus and receive B's focused transition after C has taken focus.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: an outer transaction detaches undrained focus notifications
- confidence: sure

## A raise can publish a desktop's new order before its cascade positions are preserved
- where: src/store/focus/focus.ts:155 (raiseIn)
- scenario: Use a throttled store with two unpositioned desktop windows and attach a ContainerHost. A node.reordered listener registered before the host calls flushNow() when a window is raised. The parent order has already been staged, but the host's listener has yet to write the old cascade positions. Publication subscribers can lay out the new order at swapped coordinates even though a raise should change depth while preserving position.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: reordered observers can flush before dependent placement writes
- confidence: sure

## Focusing the already-frontmost pane opens a spurious raise transaction
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: A is focused in a desktop configured with raise: 'focus', and B already occupies the last slot. Focus B with no observers changing the order. The potential-raise check opens a transaction labelled raise, but the second check performs no raise. The same focus call with focus initially empty emits no transaction, as expected when nothing moves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: potential raises are treated as actual raises when replacing focus
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 4 findings, files read: 5 -->
