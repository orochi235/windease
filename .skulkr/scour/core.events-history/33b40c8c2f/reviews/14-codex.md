## Machine calls a subscriber after it unsubscribes during delivery
- where: src/fsm.ts:74 (Machine.deliver)
- scenario: A machine subscriber tears down a view and calls the unsubscribe for that view’s subscriber during a hide transition → the view’s subscriber still runs on the disposed view because the membership filter already ran for the whole batch. An unsubscribe should stop callbacks that have yet to start.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: eager subscriber membership filter
- confidence: sure

## Gesture release silently drops a commit deferred by an async undo wrapper
- where: src/gesture.ts:161 (Gesture.release)
- scenario: A host supplies an async undo wrapper that awaits opening an undo step before invoking the supplied callback → release ends as canceled, and the callback then skips the commit because the gesture is idle. If opening the step rejects, the promise is unhandled. The synchronous release API should reject this wrapper at its boundary, as it does for async commit callbacks.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: unchecked undo wrapper result
- confidence: sure

## A split preview can retain the surviving pane's cell from its former parent
- where: src/layout-node-adapter.ts:183 (projectDropChildren)
- scenario: In an outer two-column grid, place an auto-unsplitting group in the first slot and a target at cell (1,0). The group holds the dragged child and a survivor with its own cell (1,0). Split the outer target with the dragged child → the preview projects the survivor at the old inner cell, where it competes with the split target. The actual unsplit moves the survivor across parents, clearing its old cell before restoring the group's placement, so the survivor flows into the first slot if the group itself had no cell.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: incomplete projection of survivor placement
- confidence: sure

## The layout preview of an arriving tab ignores the stack's show-dropped option
- where: src/layout-node-adapter.ts:248 (runStrategyForContainer)
- scenario: Drag a pane from another parent into a stack configured with `show: 'dropped'` and an existing active tab. An accepted insertion preview adds the pane to the strategy input but leaves the previous active tab selected, so the incoming pane is withheld. The committed cross-parent move activates and displays the arriving pane.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: preview uses pre-arrival stack config
- confidence: sure

## A rejected async gesture subscriber escapes the notification handler
- where: src/gesture.ts:234 (Gesture.notify)
- scenario: A host subscribes an async callback that saves the committed gesture state when it receives the idle notification. The save rejects → the synchronous try/catch has already finished and the rejection is unhandled. Async errors should be observed and reported just like synchronous subscriber errors.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: discarded subscriber promise
- confidence: sure

## Nested gesture cancellation can deliver an obsolete idle notification
- where: src/gesture.ts:232 (Gesture.notify)
- scenario: The first subscriber handles a gesture ending by starting a queued gesture that immediately cancels, for example when its source has disappeared. The second subscriber receives that nested gesture's idle notification and then receives the original obsolete idle notification. The stale-delivery guard should stop the outer delivery after the nested gesture changes state.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: shared idle identity defeats notification guard
- confidence: sure

## An async machine entry hook can reject unhandled
- where: src/fsm.ts:61 (Machine.send)
- scenario: A standalone machine has an async entry hook that fetches data upon entering a loading state. The fetch rejects → send already returned true and the hook's rejection escapes unhandled. The API should either enforce a synchronous hook or handle the rejection.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: discarded entry hook promise
- confidence: sure

## History accepts a restore that can mutate the store after undo has failed
- where: src/history.ts:83 (HistoryController.visit)
- scenario: A consumer passes `async snapshot => { await persistSelection(); deserialize(store, snapshot); }` to undo, which typechecks against the void callback. Undo throws and restores the cursor immediately. The async callback then hydrates the earlier snapshot after history has stopped suppressing pushes, so the store changes despite the failed undo and a subscribed history can append the earlier snapshot as a new edit. The callback type should reject this usage before it can run.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: void callback admits async restore
- confidence: sure

## The default window release watcher misses releases stopped by embedded controls
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom pointer-gesture host uses the default `watchRelease(pointerId, handlers)` as its lost-capture fallback. Capture is lost when the grip unmounts, and the pointer is released over an embedded control that stops propagation of pointerup → the bubbling window listener never sees the event and the gesture stays active. The default safety net should catch that release in capture phase, as the library's drag controller does explicitly.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: safety listener defaults to bubble phase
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
