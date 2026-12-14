## A rejected async FSM entry callback escapes as an unhandled rejection
- where: src/fsm.ts:61 (Machine.send)
- scenario: A consumer supplies an async onEnter that loads data for its new state. The callback type accepts it, but when the load rejects, send has already returned true and the discarded promise rejects unhandled. The machine should handle the rejection or require a synchronous callback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: discarded entry callback result
- confidence: sure

## Clearing history from its equality callback can resurrect an entry
- where: src/history.ts:131 (HistoryController.commit)
- scenario: An editor's equality hook detects a document change, calls history.clear() to discard the old document's history, and returns false. The outer push resumes and inserts its in-flight snapshot into the cleared stack, so current() reports an entry the hook just invalidated.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unchecked stack replacement during equality callback
- confidence: sure

## An async gesture subscriber can reject unhandled on pointer movement
- where: src/gesture.ts:234 (Gesture.notify)
- scenario: A host registers an async subscriber that updates its drag status and awaits an announcement. A rejected announcement on an arm change escapes as an unhandled rejection because notify discards the result. The existing subscriber error handling should cover this failure as it does a synchronous throw.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: discarded subscriber promise
- confidence: sure

## The default release watcher misses releases stopped by descendants
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host uses watchRelease with its default options to finish a drag after capture is lost. The pointer is released over a widget whose pointerup handler stops propagation. The release never reaches the bubbling window listener, so the drag stays active. A capture listener would see the release before that widget handles it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: release fallback defaults to bubbling
- confidence: sure

## An asynchronous gesture undo wrapper drops the release and can reject unhandled
- where: src/gesture.ts:161 (Gesture.release)
- scenario: A host supplies an async undo.transact that awaits opening an undo group and then calls apply. Its signature satisfies the declared void callback type. Release immediately reports cancellation and ends the gesture, so apply later skips the commit. A failed group open also rejects unhandled. The wrapper must apply within the release and the API should enforce that requirement.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: unguarded void transaction callback
- confidence: sure

## A split preview reserves room for a source that no longer exists
- where: src/layout-node-adapter.ts:251 (runStrategyForContainer)
- scenario: A host retains a split preview while the source panel is unmounted, then requests layout before the preview is cleared. The adapter validates the onto-child alone. The split helper fills in a bare item for the missing source, and a strip still returns two half-size panes with isPreview true. The onto-child should retain its ordinary slot with no ghost.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: split preview validates only the onto-child
- confidence: sure

## An auto-unsplit preview keeps the survivor's grid cell from its former parent
- where: src/layout-node-adapter.ts:183 (projectDropChildren)
- scenario: A grid contains an auto-unsplit group without a fixed cell. One of its two children has a fixed cell in the group's own layout. Drag the other child onto a third pane in the outer grid to split that pane. The preview lifts the survivor with its old cell and can put it out of bounds or reserve a different slot. The committed unsplit moves the survivor across parents, clears its old cell, and lets it flow in the outer grid.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: survivor projection omits cell cleanup
- confidence: sure

## A preview into a stack configured to show dropped panes still displays the old tab
- where: src/layout-node-adapter.ts:286 (runStrategyForContainer)
- scenario: An existing stack has active tab A and show set to 'dropped'. Preview inserting B from another parent. The strategy receives the original activeId, so the preview withholds B and displays A. After the move the store sets activeId to B. The preview should show the incoming tab in the body it would occupy.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: preview uses pre-arrival active tab configuration
- confidence: sure

## The history restore type accepts callbacks that can split the cursor from restored state
- where: src/history.ts:55 (HistoryController.undo and redo)
- scenario: An editor supplies an async restore that waits for document loading and then applies the supplied snapshot. The declared void return accepts the callback. History detects its promise after it starts, throws, and restores the old cursor. When loading completes, the callback still applies the other snapshot outside the suppression window. The public type should reject async restores at the call site.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: void callback type does not enforce synchronous restore
- confidence: sure

## Gesture commit can write after release has reported cancellation
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A host supplies an async commit that waits for a document update and then mutates the store. The declared void return accepts it. Release detects the promise after the callback has started, ends with cancel, and throws. The callback still mutates the store when its wait completes, after gesture teardown and outside the undo transaction. The option type should reject that callback.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: void callback type does not enforce synchronous commit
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
src/layout-node-adapter.ts
<!-- done: 10 findings, files read: 12 -->
