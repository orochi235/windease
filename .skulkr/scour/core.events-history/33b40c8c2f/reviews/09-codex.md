## A bubbling release can strand the custom seam gesture
- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: The Custom seam story and the README seam pattern use the default window listener. Release over a widget that stops pointerup propagation after capture was lost, or under an ancestor that stops propagation while capture is intact. The release never reaches the window listener, so the gesture remains active and its release listeners remain installed. A capture-phase window listener would end the gesture in both cases.
- evidence: read
- severity: medium
- size: line
- cause: release watcher defaults to the bubble phase
- confidence: sure

## A gesture restarted by a subscriber receives the previous gesture's teardown callbacks
- where: src/gesture.ts:178 (Gesture.end)
- scenario: A host subscribes to idle to start and arm a queued gesture. Cancel an armed first gesture. Publishing IDLE synchronously lets the subscriber begin and arm the second target, then the first end calls onArm(null) and onEnd. The host clears the second target's marker or resets its gesture state while state() still shows the second target armed. The first gesture's teardown should finish before the second can publish its arm.
- evidence: read
- severity: medium
- size: function
- cause: idle publishes before end callbacks complete
- confidence: sure

## The core entry point exposes a DOM reader from a non-adapter module
- where: src/index.ts:59 (childRectsForContainer export)
- scenario: A core consumer calling the exported childRectsForContainer enters src/dnd/insertionIndex.ts, queries elements, and reads getBoundingClientRect. The DOM harvesting belongs in a DOM adapter, as specified by the core boundary.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex.ts, src/dnd/DragController.ts
- size: design
- cause: DOM harvesting shares the core insertion module
- confidence: sure

## The core entry point exposes a browser observer from a non-adapter module
- where: src/index.ts:297 (observePixelRatio export)
- scenario: A browser host calling this core export reads window.devicePixelRatio and installs matchMedia listeners in src/pixel-ratio.ts. The headless guard prevents a crash without window, but the core export resolves to the implementation that reads browser state outside the DOM adapter boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio.ts
- size: design
- cause: browser observer implemented in core
- confidence: sure

## An async event listener rejection escapes listener error handling
- where: src/events.ts:31 (TypedEmitter.emit)
- scenario: A host subscribes to node.closeRequested with an async handler that awaits saving the document before closing it. When the save rejects, the listener returns a rejected promise and emit's catch never runs. The rejection goes unhandled, potentially terminating a Node host, instead of being logged under the documented listener-error isolation.
- evidence: read
- severity: medium
- size: function
- cause: listener return promises are discarded
- confidence: sure

## Serialized history entries can share mutable values with the live document
- where: src/history.ts:25 (HistoryController snapshot contract)
- scenario: An app keeps a JSON settings object, supplies it as nested node metadata, and pushes serialize(store). It then edits that settings object in place and passes it to setMeta. serialize shallow-copied the metadata bag, so the earlier undo entry already contains the edited settings. The documented serialize pairing should preserve the old values or clearly require callers to freeze or copy nested values.
- evidence: read
- severity: medium
- fix: src/snapshot/serialize.ts
- size: function
- cause: snapshot construction retains nested references
- confidence: sure

## A refused strategy drop never reaches the documented rejection error
- where: src/errors.ts:125 (StrategyRejectionError)
- scenario: A host catches StrategyRejectionError expecting to explain a rejected drop onto a full grid. The drag acceptance path returns false for canAccept refusal, and neither the drag nor store path constructs this error. The API documentation describes an exception the caller cannot receive on that path.
- evidence: read
- severity: low
- fix: src/guide/10-05-errors.stories.mdx
- size: line
- cause: exception documentation describes a boolean rejection
- confidence: sure

## An unpinned grid pane can preview a split in a different cell from the committed group
- where: src/layout-node-adapter.ts:166 (runStrategyForContainer)
- scenario: Put an unpinned pane in an explicit grid cell away from its flow slot, then split it with a pane dragged from another container. The outer preview puts the prospective group at the onto pane's explicit cell. The committed split registers the group at the end, then reorders it to the old pane's slot, clearing the group's copied cell. The new group flows into a different cell despite the preview.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/store/move/reorder.ts
- size: function
- cause: structural replacement clears the inherited grid cell
- confidence: sure

## A split over a selected stack tab previews a slot the group can lose on commit
- where: src/layout-node-adapter.ts:166 (runStrategyForContainer)
- scenario: A stack's second tab is explicitly active and its host accepts split intents. The preview gives the prospective group the active tab's ID, so the stack draws both preview halves. The committed group has a new ID, and moving the active tab out invalidates the old selection. A default stack then displays its first tab, leaving the new group unplaced.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: split preview keeps identity that stack selection depends on
- confidence: sure

## An equivalent offer from a subscriber can swallow the initial arm notification
- where: src/gesture.ts:116 (Gesture.offer)
- scenario: A host compares targets by ID and subscribes to refine a newly armed target's position. Its subscriber re-offers the same ID at the refined position. The nested offer publishes the refinement without firing onArm because it sees the same ID. The outer offer then skips onArm and returns false because its state object was replaced. The target stays armed and release commits it, but the host never gets the arm change.
- evidence: read
- severity: medium
- size: function
- cause: publication identity is used to settle arm notifications
- confidence: sure

## Release and Escape watchers follow the library window instead of the gesture window
- where: src/gesture-dom.ts:11 (cancelOnEscape) and src/gesture-dom.ts:35 (watchRelease)
- scenario: A React host portals a seam into a same-origin iframe or a popout while the application code remains in the main window. The press runs in the embedded document, but the watchers subscribe in the main window. Neither pointerup nor Escape propagates between documents, so the gesture stays active after either action. The watchers need a way to subscribe to the pressed element's owning window.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/react/RevealHandle.tsx, src/react/stories/CustomSeam.stories.tsx, src/dnd/DragController.ts
- size: design
- cause: listeners use the ambient window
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
<!-- done: 11 findings, files read: 12 -->
