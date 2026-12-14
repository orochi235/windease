## DragController performs browser DOM operations outside the designated adapters
- where: src/dnd/DragController.ts:60 (rectOf)
- scenario: Register an element and sample a drag through DragController. This core-path file reads Element geometry and ancestry, writes scroll offsets and attributes, and installs browser gesture listeners. The audit's DOM boundary puts these operations in a *-dom.ts adapter or the React layer.
- evidence: read
- severity: medium
- fix: src/dnd/DragController-dom.ts, src/dnd/DragController.ts
- size: design
- cause: DOM host resides outside the designated adapter modules
- confidence: sure

## A departing target layer can leave hover armed on an element the pointer never touched
- where: src/dnd/DragEngine/engine.ts:102 (addDropTarget)
- scenario: Register two layers for the same id, with the newer layer on a different element, and hover the newer element. Remove that layer while the pointer is still. The lower layer now supplies the bounds, but hover is kept because the id still exists. DragController stamps the lower element as hovered even if its bounds are elsewhere. Adding a replacement layer under an active stationary hover has the same stale-state problem.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: registration invalidation tracks id presence instead of effective target changes
- confidence: sure

## Cleanup for a duplicate target registration can unregister the other copy
- where: src/dnd/DragEngine/engine.ts:98 (addDropTarget)
- scenario: Reuse one DropTarget descriptor in two addDropTarget calls for the same id. Invoke the first cleanup twice, as a component plus a registry teardown can do. Both lookups find the same object, so the second cleanup removes the other live registration and its geometry.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: cleanup identifies a registration by descriptor identity
- confidence: sure

## An accepted insert policy sees the source at the wrong position
- where: src/dnd/DragEngine/accept/prospective.ts:25 (prospectiveItems)
- scenario: A drop target orders lanes and uses acceptPolicy to keep a particular item first. Drag another item into the first seam. For a new source the policy sees it appended, and for a same-parent source the policy sees its current position. It can accept a drop whose committed order violates the policy. An ordinary insert of a celled child within its own grid also shows the old cell to the policy even though moveNode clears it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/tree.ts
- size: design
- cause: acceptance never receives the requested seam or projects an in-parent insert
- confidence: sure

## Releasing with no explicit point skips hit-testing after an outside sample
- where: src/dnd/DragEngine/engine.ts:283 (drop)
- scenario: A canvas host follows the README and calls updateHoverByPoint followed by drop() with no argument. The last move was outside every target, then the canvas pans a target under the stationary pointer before release. The engine has the last cursor but skips the hit-test because there was no previous hover, so it cancels a release on the target.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: availability of a cursor sample inferred from availability of a hit
- confidence: sure

## A target replaced during release can commit the old target's intent
- where: src/dnd/DragEngine/engine.ts:286 (drop)
- scenario: A headless host responds to the release sample's hover notification by switching views and replacing the target with the same id at different bounds or with a different insertion resolver. The release proceeds using the armed candidate from the earlier registration. The final permits check tests current policies, but never tests the replacement geometry or resolves its intent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: release validates registry membership by id across synchronous host notifications
- confidence: sure

## Reused intent objects mutate published hover without notifying subscribers
- where: src/dnd/DragEngine/hover.ts:47 (withHover)
- scenario: A headless grid resolver reuses a cell intent object and updates its row after the grid scrolls under a stationary pointer. The previous published hover retains the same object, and sameIntent returns true on identity. The hover subscriber gets no notification for the new row even though release can commit it.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/hover.ts, src/dnd/DragEngine/engine.ts
- size: function
- cause: mutable intent values are shared with the producer
- confidence: sure

## Wrapping an ancestor can show as accepted when the store will refuse the drop
- where: src/dnd/DragEngine/accept/intent.ts:34 (checkIntent)
- scenario: Drag the only pane out of its autoPrune group and ask to stack it onto that same group from an enclosing drop target. The group is not below the dragged pane, so the engine accepts. stackNodes preflights the source parent's coalescence and refuses with wrap-coalesces-source-parent. The same disagreement applies to a split wrap and a supported autoUnsplit source shape.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: hover preflight omits coalescence guard used at commit
- confidence: sure

## Tear coordinates use the clipped hit box as the layout origin
- where: src/dnd/DragEngine/commit/tear.ts:25 (dropTear)
- scenario: A scroll wrapper shows the middle of a tall desktop target whose actual top is 100 pixels above the visible viewport. Release a torn tab 30 pixels below the viewport top at scale 1. The engine writes y=30 rather than y=130 in the desktop's coordinates, placing the tab above the visible drop point. The same clipped box can understate the fallback body size of a source stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: hit bounds and layout bounds share one measurement
- confidence: sure

## Tear acceptance runs the placement hook with fabricated drop geometry
- where: src/dnd/DragEngine/accept/prospective.ts:51 (prospectiveItems)
- scenario: A desktop target uses acceptPolicy to accept tears only in its lower half by inspecting the incoming item's placement.y. The built-in desktop float hook copies at.y into that field. The policy always sees y=0 during hover and release validation, even though commit supplies the real point. A target policy that only accepts the upper half can therefore let a drop land in the lower half.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: float projection receives an origin sentinel with no destination extent or sibling inputs
- confidence: sure

## Docking can move a pane before a resize lock refuses its placement cleanup
- where: src/dnd/DragEngine/commit/drop.ts:56 (commitDrop)
- scenario: A custom float strategy uses the documented float.keys contract to write size. A floated pane is then resize-locked and dragged onto a tab in a tear-enabled stack. Hover accepts and dockNode moves it, then patchPlacement throws while clearing size. The transaction keeps the move and old placement, and the active-tab write is skipped. The ordinary insertion path to the stack has the same partial dock.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: docking checks cleanup permissions after reparenting
- confidence: sure

## An incoming hidden source counts against a visible-child capacity
- where: src/dnd/DragEngine/accept/prospective.ts:39 (prospectiveItems)
- scenario: While a panel is being dragged, the app hides it in response to a shortcut or another UI action. Drop it into a destination whose visible children already equal accepts.max. A move preserves its hidden lifecycle, so the visible count would stay within the cap. Prospective items always append a cross-parent source, so the count rejects it while a hidden source already in the destination is omitted.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: line
- cause: lifecycle filtering applies only to current destination children
- confidence: sure

## An enclosing target can reject a drop for adding a child only to a nested stack
- where: src/dnd/DragEngine/accept/check.ts:34 (checkAccept)
- scenario: A custom resolver on a full outer strip returns a stack intent onto a tab inside a nested stack. The actual stack passes its own checks, but the engine also evaluates the strip's capacity with the dragged pane appended to the strip's prospective direct children. The strip's order and child count would stay the same, so the drop is refused against a child that would never be added there.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: structural acceptance projects the same addition at both destination levels
- confidence: sure

## A throwing acceptance check during the release sample strands the drag
- where: src/dnd/DragEngine/engine.ts:286 (drop)
- scenario: A custom strategy's canAccept throws during the final sample after a new config arrives, or a target resolver throws while its host is changing layout. drop has already cleared the sample queue, and the exception escapes before Gesture.release can run its exception cleanup. The engine still has an active drag. In DragController that keeps the window listeners and hover attributes armed and new drag starts are refused.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: release resampling sits outside the gesture's cleanup boundary
- confidence: sure

## Dock acceptance sees floating placement that the dock will clear
- where: src/dnd/DragEngine/accept/prospective.ts:40 (prospectiveItems)
- scenario: A tear-enabled stack has a policy that accepts source items with no floating-only placement. Drag a child with floating:true back from the built-in floating strategy. Acceptance passes the source's current floating:true to the policy and refuses it, even though the dock would clear that flag. Conversely, a policy accepting only that flag admits a child whose resulting placement lacks it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/tear.ts
- size: function
- cause: incoming layout item projection omits docking cleanup
- confidence: sure

## Reusing one callback for a replacement order control lets older cleanup delete it
- where: src/dnd/DragEngine/engine.ts:132 (registerOrderControl)
- scenario: A host reattaches control of a container using the same stable commit function, installs the replacement first, then disposes the old registration. The cleanup matches the current callback by identity and deletes the replacement. A subsequent drag silently performs an uncontrolled store move instead of reporting the proposed order.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: cleanup compares callback identity rather than registration identity
- confidence: sure

## A lifecycle dwell can make capacity validation use stale incoming placement
- where: src/dnd/DragEngine/accept/prospective.ts:40 (prospectiveItems)
- scenario: With documented lifecycle throttling enabled, hide and immediately re-show a grid pane, then increase its column span during the dwell while its previously visible record is still published. Move it into a nearly full capped grid. The destination list and guards read truth, but the incoming pane's old smaller span is read from the published record. The hover accepts and the move commits the larger span, which can leave the pane unplaced.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: line
- cause: prospective list mixes truth children with a published source record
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

<!-- done: 17 findings, files read: 8 -->
