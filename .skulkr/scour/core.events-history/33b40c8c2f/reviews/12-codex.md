## Restarting from an idle notification lets old cleanup disarm the new gesture
- where: src/gesture.ts:182 (Gesture.end)
- scenario: A host mirrors onArm into a highlight and starts and arms its next queued gesture from a subscriber when the first gesture becomes idle. The new arm callback sets the highlight, then the old end resumes and calls onArm(null), clearing it while state().armed still names the new target. Old cleanup should finish before the new gesture can publish an arm.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: idle notification precedes end callbacks
- confidence: sure

## An equivalent reentrant offer reports no arm while the target remains armed
- where: src/gesture.ts:117 (Gesture.offer)
- scenario: A subscriber refreshes a drop candidate once with a new object for the same target, using same to compare IDs. The nested offer replaces the outer offer's state object and skips onArm because the ID is equivalent. The outer offer then returns false even though the ID is armed, and onArm never announces the change from unarmed to that ID.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: state object identity controls arm callbacks and the return value
- confidence: sure

## A cell drop can commit after a transaction listener revokes permission
- where: src/gesture.ts:140 (Gesture.release)
- scenario: A grid pane is dropped into another cell of its current parent. A synchronous transaction.begin listener sets lock.move on the pane as the host enters a read-only mode. The release checked permits before that listener ran, and apply only checks gesture identity. The same-parent cell commit calls patchPlacement, which does not check lock.move, so the cell changes even though a fresh accept check would refuse it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: permission check precedes transaction callbacks
- confidence: sure

## The default release watcher can miss the release it is meant to recover
- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: A host follows the README custom seam example and calls watchRelease without options. Capture is lost and the pointer is released over a child widget that stops pointerup propagation. The window bubble listener misses the release and the gesture stays active, blocking the next drag. The default watcher should observe the release before the widget consumes it, as the built-in drag controller does.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: safety-net listeners default to the bubble phase
- confidence: sure

## Undo during an open history transaction skips the state before the edit
- where: src/history.ts:54 (HistoryController.undo)
- scenario: A headless editor records A and B, brackets an interactive multi-step edit from B to C with beginTransaction and endTransaction, and receives an undo shortcut before the edit closes. canUndo reports true and undo restores A, skipping B because the in-progress edit was never recorded. The transaction then closes with A and can overwrite B in the redo tail when no equals callback was configured. Undo should be refused while the edit is open or account for the pending edit as its own step.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: history navigation ignores transaction depth
- confidence: sure

## A split preview keeps a zoom that the drop releases
- where: src/layout-node-adapter.ts:161 (runStrategyForContainer)
- scenario: A strip has visible children A and B and zoom: A. Split an incoming pane onto A. The preview uses A's ID for the synthetic group and divides the full zoomed viewport between A and the source. The drop creates a group with a new ID, so zoom: A no longer matches a direct child and B regains its share of the viewport. The highlighted split and the resulting panes use different slot sizes.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: synthetic wrapper reuses the original child's ID
- confidence: sure

## A subscription created during a nested transition can receive an older transition
- where: src/fsm.ts:63 (Machine.deliver)
- scenario: In B's entry hook a machine sends the event into C. In C's entry hook a new observer reads state C and subscribes for subsequent changes. The outer send drains the queue afterward and sends the new observer A → B and B → C, so it can run B's effects after the observer was installed in C. A subscription should observe transitions accepted after it was installed.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: subscriber membership is captured at delivery time
- confidence: sure

## A sticky slot's split preview leaves the dragged half in scrolling content
- where: src/layout-node-adapter.ts:230 (runStrategyForContainer)
- scenario: Split a top-sticky grid cell horizontally after the grid has scrolled. The outer grid reports its sticky inset for ontoId. The adapter adds both halves to placements but leaves sticky keyed only by ontoId, so applying stuckRect moves the onto half while the source half stays at its unscrolled row. After drop, the new group inherits the sticky placement and carries both halves together.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: splitting the slot remaps rectangles without remapping sticky insets
- confidence: sure

## Gesture fallback listeners use the wrong window for an iframe portal
- where: src/gesture-dom.ts:55 (watchRelease)
- scenario: A React app in the top window portals its workspace into a same-origin iframe. A custom seam in that workspace uses the documented watchRelease and cancelOnEscape helpers. Pointer releases and Escape in the iframe never reach the top window, so a release after lost capture leaves the seam active. Both helpers need the gesture element's owning window.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/react/RevealHandle.tsx, src/react/dnd/pointerDrag.ts, src/react/stories/CustomSeam.stories.tsx, README.md
- size: design
- cause: listeners bind to the module's global window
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

<!-- done: 8 findings, files read: 12 -->
