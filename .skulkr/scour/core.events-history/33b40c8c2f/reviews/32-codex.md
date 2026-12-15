## Async restore callbacks typecheck and can change the document after undo reports failure
- where: src/history.ts:59 (HistoryController.undo)
- scenario: Use the documented serialize/deserialize setup and load a saved snapshot in an async restore callback before calling deserialize. TypeScript accepts the callback. Undo throws and resets its cursor, then the callback resumes and hydrates the document with history recording enabled again. The restored document and the reported undo outcome disagree. Redo accepts the same callback.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: design
- cause: void callback type accepts promises and the runtime check occurs after invocation
- confidence: sure

## Async gesture commits can change placement after the gesture reports cancellation
- where: src/gesture.ts:180 (Gesture.release)
- scenario: Give a headless gesture an async commit that awaits a host confirmation and then sets placement. This typechecks. Releasing throws and announces cancellation, but confirming still moves the pane outside the gesture's undo transaction. The commit and transaction wrapper types should enforce the documented synchronous contract.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/react/useGesture.ts
- size: design
- cause: void return types accept asynchronous implementations
- confidence: sure

## A release can return success after announcing cancellation for the same gesture
- where: src/gesture.ts:180 (Gesture.release)
- scenario: A synchronous commit writes placement. A listener reacting to that write cancels the gesture as part of closing the editing surface. Cancel immediately calls onEnd('cancel'), then commit returns and release returns true. Hosts using the release result and hosts using onEnd receive opposite outcomes for the same completed write.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: cancellation finalizes the gesture while its commit is on the stack
- confidence: sure

## A descendant can block the default release watcher after capture is lost
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host relies on the documented window fallback after failed capture and supplies only targetWindow. When the release lands on a control that stops pointerup propagation, the window bubble listener never sees it. The gesture remains active and the release listeners remain attached until another cleanup path runs.
- evidence: read
- severity: low
- fix: src/gesture-dom.ts
- size: line
- cause: fallback release listener defaults to bubbling
- confidence: sure

## A synchronous placement restore can discard the remaining redo history on the next microtask
- where: src/history.ts:79 (HistoryController.visit)
- scenario: Record pane positions via the store's normal subscription and use a synchronous undo callback that restores the saved position with patchPlacement. The store schedules its subscriber on a microtask. visit clears its restoring flag before that subscriber calls history.push, which records the restored position as a new edit and discards redo. Synchronizing the cursor with the restored position should preserve redo.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: design
- cause: push suppression ends before batched store notifications are delivered
- confidence: sure

## A reentrant store event can run an entry hook with the machine already in a different state
- where: src/fsm.ts:88 (Machine.send)
- scenario: Register a node with a lifecycle Machine that starts an effect in onEnter.visible and stops it in onEnter.hidden. Have a node.transitioned listener hide the node immediately when it becomes visible, for example when its containing view is closed. The observer emits the event before the visible hook. The nested hide runs the hidden hook first, then the outer send runs the visible hook against the hidden machine and leaves the effect active.
- evidence: read
- severity: low
- fix: src/fsm.ts, src/store/lifecycle.ts
- size: design
- cause: observer reentry can overtake the interrupted transition's entry hook
- confidence: sure

## Pinned reorders can draw hidden-pane reveal handles in the wrong order
- where: src/layout-node-adapter.ts:410 (runStrategyForContainer)
- scenario: In a strip configured for neighbor resize and overshoot hide, order the children as visible S, hidden pinned H1, hidden H2, visible A. Drag S after A. The projected order is H2, H1, A, S because H1 holds slot 1. The adapter gives both hidden panes the new before slot, but hands them to strip in old H1, H2 order. Reveal handles sharing that seam appear in the reverse order from the committed layout.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: hidden slot indices update without reordering the hidden items
- confidence: sure

## A split preview can succeed after its source pane disappears
- where: src/layout-node-adapter.ts:363 (runStrategyForContainer)
- scenario: A headless host keeps a split preview from its last pointer sample and lays it out after the source pane is unregistered, with no explicit insertItem. The adapter still splits the target slot and reports isPreview true, because splitPreviewPlacements fills in a bare item for the missing pane. The same missing source in an insertion preview returns the ordinary layout. The split cannot commit and should likewise leave the target undivided.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: line
- cause: stale-source validation skips split previews
- confidence: sure

## History restores through normal store setters still fail on locks
- where: src/history.ts:88 (HistoryController.visit)
- scenario: Following the lock section of docs/concepts.md, undo a pane move with a synchronous restore callback that calls moveNode after the host has locked the pane. HistoryController invokes the callback directly, so moveNode throws LockedError and undo fails. The guide promises HistoryController suspends locks internally. Deserialization suspends them on its own path.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: the guide extends deserialize's lock bypass to arbitrary history restore callbacks
- confidence: sure

## A pinned pane previews at its old index when its former group prunes
- where: src/layout-node-adapter.ts:396 (runStrategyForContainer)
- scenario: A strip contains an auto-pruning group G followed by A, B and C. G contains just P, pinned at 0. Drag P out of G to the end of the strip. The preview inserts P at the end, removes G, then routes P back to slot 0 using its source pin. The committed move gives P its new pin before G prunes, leaving it after C. The acceptance projection already uses the landed pin in this case.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: line
- cause: the second pin-routing pass reads the incoming pane's old parent-relative index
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
