## Rejecting gesture subscribers produce unhandled promise rejections
- where: src/gesture.ts:234 (Gesture.notify)
- scenario: A host subscribes with an async callback that awaits a state update and rejects. The void callback type accepts it, but the synchronous catch never sees the rejection, which escapes to the application's unhandled-rejection handler. Other notification APIs in this area handle both thrown errors and rejected promises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscriber return value discarded
- confidence: sure

## Unsubscribing a machine listener during delivery still calls it
- where: src/fsm.ts:74 (Machine.deliver)
- scenario: A lifecycle listener tears down a component and unsubscribes that component's machine listener in response to a transition. The component listener was already included in the filtered array and still runs after teardown. An unsubscribe in onEnter or before a queued transition is delivered does suppress the listener, so teardown behavior changes depending on where it runs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subscription membership checked before invoking earlier listeners
- confidence: sure

## A subscriber can commit an armed target before its arm callback fires
- where: src/gesture.ts:119 (Gesture.offer)
- scenario: A headless host subscribes and immediately releases when the published state becomes armed. Commit runs and onArm receives null on teardown, but it never received the target, despite the documented callback on every armed-target change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: publishing an arm can synchronously end the gesture before reporting the arm
- confidence: sure

## Async gesture transaction wrappers can reject after release reports success
- where: src/gesture.ts:161 (Gesture.release)
- scenario: A host supplies an async undo.transact wrapper that calls apply synchronously in its transaction, then awaits saving the undo log. Its save fails after release has returned true and emitted onEnd('commit'). The rejected promise is discarded and becomes an unhandled rejection. If the wrapper awaits before apply, release instead silently cancels and the eventual apply is dropped. Both wrappers satisfy the declared void callback signature.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: undo wrapper admits async callbacks without validating or handling completion
- confidence: sure

## Async machine entry hooks can reject without a handler
- where: src/fsm.ts:61 (Machine.send)
- scenario: A custom machine enters a state that starts an async load in onEnter. On a failed load the hook's rejection is unhandled, even though the void hook type accepts the callback. send has already reported the transition as accepted. Machine subscriptions already observe rejected callbacks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: entry hook return value discarded
- confidence: sure

## Auto-unsplit preview can send a surviving pane to a cell it will never occupy
- where: src/layout-node-adapter.ts:183 (projectDropChildren)
- scenario: In a grid with an autoUnsplit group at its flow position, the surviving pane still carries an explicit cell from its layout inside the group. Previewing a split of the departing pane onto another child of the outer grid projects the survivor with that inner cell. It can collide and become unplaced. On drop, unsplitNode moves the survivor across parents, clearing cell, and restores a cell only if the old group had one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replacement projection keeps a parent-relative cell the committed move clears
- confidence: sure

## Reveal handles disappear while a container displays a drop preview
- where: src/layout-node-adapter.ts:288 (runStrategyForContainer)
- scenario: A strip configured with overshoot hide has a hidden middle pane and a reveal handle. During an insert or split preview, the strategy receives no hidden items, so all of its reveal handles disappear even when their neighboring visible panes have not changed. Their before indexes can be projected along with the visible order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview drops the entire hidden-child projection
- confidence: sure

## The documented release watcher can miss a pointerup handled by another widget
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom seam follows the README call with no capture option. Pointer capture is lost and the user releases over a widget whose pointerup handler stops propagation. The window's bubble listener never receives the release, leaving the gesture and its watcher active. The built-in pointer adapters opt into capture to see that release.
- evidence: read
- severity: medium
- fix: README.md
- size: line
- cause: documented fallback uses a bubbling listener by default
- confidence: sure

## Insert previews can reflow a layout without rendering the dragged pane
- where: src/layout-node-adapter.ts:292 (runStrategyForContainer)
- scenario: Drag a sized pane from a different parent into a store-driven Container using justifiedStrategy. The adapter splices the source into the items fed to the strategy, which computes rectangles for the new row, but justifiedStrategy does not read preview or set isPreview. Container uses that flag to add the incoming pane to its render entries, so the row reflows around a blank slot even though a preview rect exists for the source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adapter projects a preview but leaves its status entirely to the strategy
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

<!-- done: 9 findings, files read: 12 -->
