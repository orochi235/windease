## An async gesture subscriber can produce an unhandled rejection
- where: src/gesture.ts:234 (Gesture.notify)
- scenario: A consumer subscribes with an async callback to persist the final gesture state. The persistence call rejects after release. The subscriber call returned normally with a promise, so the catch never sees the failure and the host receives an unhandled rejection instead of the subscriber-failure trace.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: subscriber return value discarded
- confidence: sure

## An async machine entry callback can produce an unhandled rejection
- where: src/fsm.ts:61 (Machine.send)
- scenario: A custom machine enters a saving state with an async onEnter callback that awaits a request. The callback typechecks and the request fails. send reports success and the rejection escapes to the host, whereas a synchronous entry failure reaches the caller of send and async subscriber failures are handled.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: function
- cause: entry callback return value discarded
- confidence: sure

## A deferred undo wrapper silently drops an armed gesture
- where: src/gesture.ts:161 (Gesture.release)
- scenario: A custom gesture wraps its labeled commit in an async transaction that obtains a persistence lock before calling apply. The wrapper typechecks. release sees committed as false and ends the gesture as canceled, then apply sees the idle generation and drops the permitted commit when the lock arrives. A rejection from the wrapper also escapes unhandled.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/react/useGesture.ts
- size: design
- cause: void transaction callback permits deferred execution
- confidence: sure

## Undo suppresses the new document's baseline after a history reset
- where: src/history.ts:47 (HistoryController.push)
- scenario: An undo restores a document selection. A synchronous restore listener switches to a different document, calls clear(), and pushes that document's initial snapshot. clear replaces the stack, but applying still discards the seed push. After the first edit in the new document, canUndo is false because its opening snapshot is missing.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: function
- cause: restore suppression spans a replacement history
- confidence: sure

## An auto-unsplit drop preview allocates space to a survivor the container cannot render
- where: src/layout-node-adapter.ts:188 (projectDropChildren)
- scenario: In a strip, drag one pane out of a two-pane autoUnsplit group onto its grandparent. During the accepted insert preview the adapter lays out the remaining pane under its own id in the group's old slot. Container.tsx renders the current direct children plus a ghost for the dragged pane only. It has no direct-child entry for the survivor, and the existing group has lost its rect, so the survivor's slot goes blank until drop or cancel.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/react/Container.tsx
- size: design
- cause: projected replacement identity absent from render entries
- confidence: sure

## An auto-unsplit preview carries the survivor's old grid cell into the grandparent
- where: src/layout-node-adapter.ts:183 (projectDropChildren)
- scenario: A grid nested in another grid has autoUnsplit enabled, an explicitly celled survivor, and a wrapper that flows in the outer grid. Split the other pane onto a sibling in the outer grid with layout previews enabled. The projection gives the survivor its cell from the inner grid, which can move it or displace another pane in the outer grid. The committed unsplit moves the survivor through the store, which clears its old cell before inheriting the wrapper placement.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: line
- cause: old parent-relative cell retained during projection
- confidence: sure

## Drop previews remove the reveal handles for unrelated hidden panes
- where: src/layout-node-adapter.ts:288 (runStrategyForContainer)
- scenario: Hide a pane by dragging a neighbor seam in a strip configured with resizeMode 'neighbor' and overshoot 'hide'. Then drag a different pane over an accepted insertion seam in that strip. The hidden pane still belongs to the strip, but its reveal handle disappears until the preview ends. The strip can place the handle at the hidden pane's projected slot if the adapter supplies its hidden item and recomputes before against the projected order.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: hidden children omitted from all projected layouts
- confidence: sure

## An insert preview into a stack ignores its show-dropped policy
- where: src/layout-node-adapter.ts:289 (runStrategyForContainer)
- scenario: Move a pane from another container toward a stack configured with show 'dropped' and an existing activeId, using a body target that accepts insert drops. The projected items include the arrival, but layout receives the old activeId and withholds the arrival from placements. The same drop calls showArrival after the move, making the incoming pane active. The live layout should place the pane the drop will show.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: prospective items paired with unprojected active tab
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
