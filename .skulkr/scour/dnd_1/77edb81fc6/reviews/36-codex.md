## Admission drops the active drag from collapse queries
- where: src/dnd/DragEngine/accept/prospective.ts:87 (prospectiveItems)
- scenario: A strip contains an empty drop-capable tray, and the store uses the documented collapse({ to: 0, dragTo: 80 }) policy. While the tray is open for an admissible drag, drop over the strip outside the tray. The layout sees the tray at 80 px, but the prospective items passed to the strip's acceptance policy describe the tray at 0 px. A capacity policy that reserves room for the open tray can therefore accept an insertion it would refuse against the visible layout. The wrap projection also omits the drag at line 185.
- evidence: read
- severity: medium
- size: function
- cause: collapse query loses session context
- confidence: sure

## A controlled source cannot move a pane to a grid cell
- where: src/dnd/DragEngine/accept/check.ts:47 (checkAccept)
- scenario: Drag a pane out of a strip with onChildOrderChange and onto an available cell in an uncontrolled grid. The source-order guard rejects every cross-parent cell intent before grid admission. The order callback mechanism already carries both the settled destination order and the cell, so the source owner should receive the proposal as it does for a cross-parent seam drop. Removing the guard alone would fall through to a store write because the cell commit consults only destination control.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: cell drops check source and destination order ownership asymmetrically
- confidence: sure

## A same-grid cell release can commit after the target disappears
- where: src/dnd/DragEngine/commit/drop.ts:109 (commitDrop)
- scenario: A grid registers a present callback and offers a same-parent cell drop. During the final release admission, its acceptPolicy synchronously dismisses the target in host state and returns true. The registration object still exists, so Gesture's permission and engine identity checks pass. The same-parent branch writes placement.cell without calling live(), even though live() would observe that the target is absent. The controlled insert branch has the same gap before calling its order owner.
- evidence: read
- severity: medium
- size: function
- cause: early commit branches skip offer liveness
- confidence: sure

## Drop admission forwards scalar configs as strategy options
- where: src/dnd/DragEngine/accept/check.ts:218 (checkTargetPolicy)
- scenario: A container holds a scalar config, which the layout host supports by supplying default options. Register an acceptPolicy that checks for an empty options bag, or a custom canAccept that treats a non-object options value as invalid. The drop passes the original scalar under a type cast, so the default layout works while drops into it can be refused. The redirected policy and assigned-page projection also bypass strategyOptions.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: line
- cause: admission bypasses shared config normalization
- confidence: sure

## A display-none registration masks a visible fallback target for the same node
- where: src/dnd/DragController.ts:406 (registerDropTarget)
- scenario: A responsive layout registers desktop and compact views for one container ID. Both elements stay mounted, and CSS gives the newer compact view display:none at desktop width. The controller still reports that registration as present, so its zero-area bounds replace the visible view's bounds and no drop is offered. The visible registration should supply the target geometry, just as it does when the newer registration's element is disconnected or visibility-hidden.
- evidence: read
- severity: medium
- size: function
- cause: layer presence ignores CSS box suppression
- confidence: sure

## Hidden parts of targets outside the browser viewport can receive captured releases
- where: src/dnd/DragController.ts:165 (targetBounds)
- scenario: A tall drop container extends past the bottom of the viewport. With pointer capture, release below the browser content area at a client point still inside the element's uncut bounding rect. The window safety net offers that point to the engine, which can commit against the offscreen portion because the controller skips root and viewport-propagated body clips without intersecting the viewport.
- evidence: read
- severity: medium
- size: function
- cause: viewport clip omitted from hit bounds
- confidence: sure

## Float-wrapper admission pairs the replacement slot with stale strategy state
- where: src/dnd/DragEngine/accept/check.ts:272 (checkTargetPolicy)
- scenario: Use a strategy like the indexed floating strategy in DragEngine.intent.test.ts, where placement.slot points into a state map of coordinates. Let canAccept validate that the candidate's slot has coordinates in context.state. Wrapping projects the new slot key into the candidate, but canAccept receives the old state keyed by the original slot. It rejects a wrapper whose commit would create the missing entry.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/tear.ts
- size: design
- cause: wrapper projection carries placement without its state
- confidence: sure

## Floating wrapper admission can run a full strategy layout on every pointer sample
- where: src/dnd/DragEngine/accept/prospective.ts:160 (projectedWrapItems)
- scenario: A host uses the documented place/release float hooks without a replace hook, as the indexed floating strategy in DragEngine.intent.test.ts does. Give that strategy a layout that sorts its children before placing them. Hovering a stack or split over a floating pane calls floatWrapProjection, which asks the strategy to lay out all residents to locate the pane on every admission. Even a constant-time canAccept runs behind an O(n log n) layout on each pointermove.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: hover projection recomputes the incumbent layout
- confidence: sure

## Stack and split commits keep docking decisions from before the wrapper ID callback
- where: src/dnd/DragEngine/commit/drop.ts:60 (commitDrop)
- scenario: Drop a floating pane onto an ordinary pane to create a tear-enabled stack. The host's makeStackId callback updates the dragged pane's parent or that parent's strategy while allocating the ID. Admission reruns against the new source and can approve a plain stack or a dock from a different strategy, but dropStack receives the old float strategy captured before the callback. The commit can clear placement keys or release state belonging to the wrong strategy. Likewise, a split captures from before dropSplit calls the source-wrapper ID factory.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: admission refresh and docking plan use different source snapshots
- confidence: sure

## A tear can commit geometry that its acceptance policy never checked
- where: src/dnd/DragEngine/commit/tear.ts:25 (dropTear)
- scenario: A floating surface's drop policy admits a tab at the projected local point and synchronously scrolls the surface in response. Admission calculated that point before consulting the policy. dropTear then recomputes the input from the changed scroll offset and floats at the second point. The release remains live because its screen point and target registration are unchanged. A point-dependent policy can therefore allow one side of a boundary while the tear lands on the other.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: tear coordinate projection is discarded after admission
- confidence: sure

## Scroll listeners outlive drop registrations in still-connected shadow hosts
- where: src/dnd/DragController.ts:665 (bindWindowScroll)
- scenario: During a drag, a view unmounts its drop target and scroller from a shadow root but keeps the custom element connected. That root stays in the listener set through later target registrations because pruning checks the host's connection only. Scrolling unrelated content in the old root still queues hover work, and repeated registration churn accumulates listeners until release.
- evidence: read
- severity: low
- size: function
- cause: scroll listener lifetime follows host connectivity instead of registration use
- confidence: sure

## A wrap's collapse policy sees the old parent order instead of the projected order
- where: src/dnd/DragEngine/accept/prospective.ts:156 (projectedWrapItems)
- scenario: In a strip, drop one pane onto a sibling near a held pin so the new wrapper settles in a different slot. A collapse policy for an empty tray uses getNode(parentId).container.childOrder to decide whether the tray is beside a wrapper. Admission builds the new order for canAccept, but its collapse projection only removes departures from old records. It keeps the old onto-child record and order, so the policy can assign a different tray extent from the committed layout.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: wrap order is omitted from the collapse projection
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts
<!-- done: 12 findings, files read: 8 -->
