## Hover accepts a wrap that the store rejects because it would dissolve the source parent
- where: src/dnd/DragEngine/accept/intent.ts:56 (checkIntent)
- scenario: Drag the only tab out of an auto-pruning stack nested inside a panel and ask an outer target to stack or split it onto that panel. The panel is an ancestor of the tab, so the descendant check passes. Hover reports acceptance, but the store's assertWrapKeepsTarget rejects the operation and release does nothing.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: missing wrap-coalescence preflight
- confidence: sure

## Same-parent cell drops bypass strategy acceptance
- where: src/dnd/DragEngine/accept/check.ts:137 (checkTargetPolicy)
- scenario: A headless grid host supplies a strategy whose canAccept reserves the first row for headers and offers a regular panel a first-row cell. The prospective item models the new cell, but the strategy only gets to reject that placement when the source is in another parent. When dragging an existing child, the engine commits the forbidden placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder exemption applied to explicit placement changes
- confidence: sure

## Acceptance policies see a stale cell when an existing child drops back into flow
- where: src/dnd/DragEngine/accept/prospective.ts:33 (prospectiveItems)
- scenario: Configure acceptPolicy to require a specific panel to keep a cell, then drag that panel within its grid to an insertion seam. The policy sees the old cell and accepts, but commitDrop moves the child with clearCell and the cell disappears. An incoming child on the insert path already has its cell removed from the prospective item.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cell clearing only modeled for incoming sources
- confidence: sure

## Scroll clipping shifts the origin of a torn-out tab
- where: src/dnd/DragEngine/commit/tear.ts:25 (dropTear)
- scenario: Register a desktop target inside a scroll wrapper and scroll its actual top 100 pixels above the viewport. Tear a tab at the visible viewport top. DragController supplies the clipped rectangle as bounds, so dropTear writes y=0, drawing the tab 100 pixels above the cursor. The same clipping shrinks the dimensions supplied to float.place and to tornSize for a clipped source stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: one rectangle used for hit clipping and layout coordinates
- confidence: sure

## Tear preview can reject a drop that the float hook would admit at the cursor
- where: src/dnd/DragEngine/accept/prospective.ts:51 (prospectiveItems)
- scenario: A custom desktop strategy floats into a side chosen from the drop point and passes the resulting placement to canAccept to check that side's capacity. When its left side is full and right side is open, hovering the right side still checks the placement at x=0. Release repeats the same rejection even though floatNode would pass the actual point, available items and container extent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: acceptance supplies placeholder float inputs
- confidence: sure

## A rejected float placement can still change the tab's size
- where: src/dnd/DragEngine/commit/tear.ts:31 (dropTear)
- scenario: A custom floating strategy writes placement.size as one of its float keys. Tear a resize-locked tab from a stack configured with tearSize. Hover permits the tear, then floatNode writes the new preferredSize before patchPlacement rejects the locked size change. The tab stays in the stack with altered hints after the failed drop.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: placement validation follows the first mutation
- confidence: sure

## Drag target options cannot turn off splitting on an older registration
- where: src/dnd/DragController.ts:185 (registerDropTarget)
- scenario: Layer a controller registration with splits: false over a splitting target for the same ID to make the replacement cede an edge to an ancestor. The adapter omits false, so the engine inherits splits: true and never calls the cedes callback. This differs from adding the same two registrations directly to DragEngine.
- evidence: read
- severity: low
- fix:
- size: line
- cause: boolean forwarded only when truthy
- confidence: sure

## Removing the top registration leaves stale hover on the surviving layer
- where: src/dnd/DragEngine/engine.ts:103 (addDropTarget)
- scenario: A container has a base drop registration and a temporary override whose acceptPolicy refuses. While the pointer is stationary over the target, unmount the override. The base accepts but the engine keeps rejected hover until a pointer sample or release. DragController immediately stamps the stale rejection onto the surviving element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target removal only resamples when the entire ID disappears
- confidence: sure

## Calling an old cleanup twice can remove another live registration
- where: src/dnd/DragEngine/engine.ts:99 (addDropTarget)
- scenario: Register the same reusable DropTarget object twice under one ID. Call the first cleanup manually and again during host teardown. Both invocations remove an occurrence of the same object, so the second registration silently stops hit-testing even though its owner never cleaned it up.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup tracks the shared target object instead of a registration
- confidence: sure

## A reused intent object can change public hover without notifying subscribers
- where: src/dnd/DragEngine/hover.ts:48 (withHover)
- scenario: A headless target reuses one mutable cell intent to avoid allocation and changes its column when the grid scrolls during a stationary drag. The published hover holds that same object, so its column changes before comparison. sameIntent sees the same reference and withHover skips notification, leaving the rendered cell highlight stale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: published hover aliases callback-owned intent data
- confidence: sure

## A retained collapse drag starts answering for the next drag's source
- where: src/dnd/DragEngine/engine.ts:192 (tryBegin)
- scenario: A host saves collapseDrag() for panel A and hands it to a ContainerHost. Cancel A, then start B before that host receives the replacement drag. The saved object's ids still name A but its accepts callback reads the engine's active source B. A policy opening a drawer only for A can therefore answer inconsistently for a single CollapseDrag object.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-drag callback reads global active state
- confidence: sure

## A synchronous auto-scroll sample can publish the pre-scroll target last
- where: src/dnd/DragEngine/engine.ts:227 (sample)
- scenario: With the default inline scheduler, scroll near the lower edge of a nested target so its bottom moves above the stationary cursor while the enclosing target remains underneath. The nested sample hits the enclosing target and publishes it. The original sample resumes and offers the nested target it hit before scrolling, so hover ends on a target no longer under the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inline resampling runs before the original sample finishes
- confidence: sure

## A strategy exception during release sampling leaves the drag active
- where: src/dnd/DragEngine/engine.ts:286 (drop)
- scenario: Start a drag over a valid grid, then update its options while the pointer is held so maxItems and maxRows are both set. Grid canAccept throws on that combination. Release samples before Gesture.release enters its cleanup path, so the exception leaves the drag active, blocks the next drag, and retains the controller's window listeners until an explicit cancel.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: release resampling outside the gesture cleanup
- confidence: sure

## A hidden source counts against the destination's visible-child limit
- where: src/dnd/DragEngine/accept/prospective.ts:40 (prospectiveItems)
- scenario: In a headless drag, hide the dragged panel before release. Drop it in a container at its visible-child limit. The destination's existing hidden children are omitted, but the newly incoming hidden source is appended to the acceptance list. The drop is refused even though moving it leaves the visible count unchanged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incoming source bypasses lifecycle filtering
- confidence: sure

## Docking can move a resize-locked child and then fail to clear its floating placement
- where: src/dnd/DragEngine/commit/drop.ts:51 (commitDrop)
- scenario: Use a custom float hook that records its floating size in placement.size. Float a panel, set lock.resize, and drop it onto a tab in a tear-enabled stack. Docking first moves the panel and then attempts to clear the size key. The patch throws, leaving the panel reparented with its floating placement and the old parent's float state still present, while the requested active-tab update is skipped.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: dock release patch validated after reparenting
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

<!-- done: 15 findings, files read: 8 -->
