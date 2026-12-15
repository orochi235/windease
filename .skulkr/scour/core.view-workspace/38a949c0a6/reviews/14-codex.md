The frozen commit does not contain the listed path `src/throttle.ts`. The `src/throttle/` directory was outside the listed scope.

## Importing core reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: Import core in a browser without a trace override → initialization reads Window.localStorage even if tracing stays off. Browser configuration should run in an adapter so importing core performs no DOM read.
- evidence: read
- severity: low
- fix: src/trace-dom.ts (new), package.json
- size: design
- cause: browser configuration in core module initialization
- confidence: sure

## Individual CSS rotation is missing from projected focus and drop geometry
- where: src/view-dom.ts:123 (linearTransform)
- scenario: Style a container ancestor with `rotate: 180deg` and put a panel at its layout left → the measured container has the same width and height, and elementTransform projects the panel onto the screen left although it is drawn on the right. The focus and unshifted drop projections should follow the actual panel position just as they do with `transform: rotate(180deg)`.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: composition reads transform and scale but omits rotate
- confidence: sure

## The exported identity view accepts writes that throw
- where: src/view.ts:20 (IDENTITY_VIEW)
- scenario: Use `let view: View = IDENTITY_VIEW` as initial pan state and update `view.x` on the first drag → TypeScript accepts the write, but the object is frozen and the update throws in an ES module. The public type should expose the read-only contract or the caller should receive mutable state.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: frozen singleton exposed through a mutable type
- confidence: sure

## Changing a seam's axis or sized endpoint leaves old drag events valid
- where: src/workspace.ts:81 (seamId), src/workspace.ts:470 (dispatchWorkspaceSeam)
- scenario: Switch a responsive workspace from a left sidebar to a top sidebar while retaining the two root IDs. A drag event retained from the horizontal handle, with both dx and dy from a diagonal pointer move, matches the new vertical seam ID and writes height. Switching sizes from 'before' to 'after' likewise lets a retained event resize the other root. Each event should affect only the seam configuration that emitted its handle.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: affordance identity omits axis and sized endpoint
- confidence: sure

## A removed workspace root still affects the remaining seams
- where: src/workspace.ts:232 (workspaceSizing), src/workspace.ts:112 (resizeLocked), src/workspace.ts:135 (hiddenEndpoint)
- scenario: Conditionally unmount one WorkspaceRoot while retaining its store node and seam declaration, as when switching views without discarding a panel tree. The binding drops that ID from roots and rects. A resize-locked node still blocks a remaining seam on the same sized root and axis because the missing rect counts as an unmeasured neighbor. A hidden node can mark its surviving neighbor as fill, overriding its saved size, or place a reveal handle there that changes the detached node's lifecycle. Seams involving an endpoint outside this workspace should have no effect.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: seam validation checks the store without checking workspace membership
- confidence: sure

## Stopping an event recorder before restoring an emit spy leaves its wrapper installed
- where: src/test-utils/record-events.ts:42 (recordEvents)
- scenario: Start a recorder on a shared test store, wrap store.events.emit with a call-through spy, call recorder.stop(), then restore the spy in test cleanup. Stop drops the binding because emit is currently the spy. Restoring the spy puts back the stopped recorder's wrapper. Repeating that sequence on the same store adds one forwarding wrapper per test, so emission cost and retained closures grow with teardown count. Cleanup should release the capture without leaving an accumulating method chain.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: recorder teardown depends on owning the current emit method
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 6 -->
