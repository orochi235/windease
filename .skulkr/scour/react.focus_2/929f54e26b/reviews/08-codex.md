## Flow geometry forgets to exclude panes that lose their shadow slot
- where: src/react/focus/useFlowGeometry.ts:51 (flowPaneElements)
- scenario: Give a flow pane a named slot in an open shadow host, then change its slot to a name the host does not provide. The pane remains mounted and is still a shown child in the store. The walk skips its light-DOM element entirely, so refresh deletes the old rect and removes the child from consideration for the CSS-hidden exclusions. useGeometrySource().isPlaced(id) becomes undefined instead of false. The placed renderer explicitly scans such undistributed children and reports them hidden.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: flow scan only visits distributed content
- confidence: sure

## Inserting a sibling outside the focus root can leave the roving tab stop on a hidden pane
- where: src/react/focus/visibility-watch.ts:62 (watchVisibility)
- scenario: Style the selected pane with a host-owned adjacent-sibling selector, such as `.hide-first + .windease-focus-root [data-node="a"] { visibility: hidden }`. Insert the matching sibling before the focus root using the DOM. The root and pane stay mounted and keep their sizes, but the current tab stop becomes hidden. The mutation is a childList record on the root's parent, which this watcher observes only for attributes. The ancestry watcher sees the same ancestry, and the stylesheet watcher sees no sheet edit. The next visible pane should become the tab entry when the first disappears.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: ancestor observer omits child-list changes
- confidence: sure

## A visible child cannot publish geometry through a visibility-hidden shell
- where: src/react/focus/usePublishGeometry.ts:383 (usePublishGeometry)
- scenario: Set a container shell to `visibility: hidden` to hide its chrome and give one pane `visibility: visible`. CSS draws that pane and the DOM focus adapter accepts the visible wrapper. The shell visibility check nevertheless prevents the container from owning geometry or publishing any children. An ordinary flow container loses its measured child rects too because its flow publisher requires that owner. The visible override should retain geometry for directional focus.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/domFocusAdapter.ts
- size: function
- cause: shell visibility gates descendant rendering
- confidence: sure

## Rotating a CSS sticky box rotates the reported sticking direction
- where: src/react/focus/placement-scroll.ts:25 (placementScroll)
- scenario: Put a placement slot inside a wrapper with `position: sticky; top: 0; transform: rotate(90deg)` in an unrotated vertical scroller. The wrapper still sticks by moving vertically in its containing coordinate space. Its own rotation turns the measured local Y axis sideways, so the publisher projects the live sticky correction horizontally and leaves the pane's reported Y scrolling away.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: sticky offset is projected through the sticky box's own transform
- confidence: sure

## Flow teardown can withdraw exclusions without notifying geometry subscribers
- where: src/react/focus/useFlowGeometry.ts:302 (useFlowGeometry)
- scenario: A flow measurement sharing its owner with a surviving outer preset reports a CSS-hidden child and writes no rects. Unmount just the measuring renderer. The cleanup withdraws the exclusion via publishExclusions(), but clear(true) only commits when it deletes a rect. A registry subscriber receives no notice that isPlaced(child) changed from false to undefined.
- evidence: read
- severity: low
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: cleanup ignores an exclusion-only change
- confidence: sure

## A moved pane's old rect can be treated as current when its destination has no drawn frame
- where: src/react/focus/useGeometrySource.ts:217 (useGeometrySource)
- scenario: Move a pane with a published collapsed rect from a placed container into a shown flow parent that has no mounted geometry publisher. Query showing from a store event listener after the move commits and before React withdraws the old rect. The source looks up the new parent's frame, finds none and returns undefined from isCurrent. Showing still reads the old collapsed rect and can exclude a pane that the new tree says is open.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts, src/react/focus/usePublishGeometry.ts, src/react/focus/useFlowGeometry.ts
- size: design
- cause: rects lack the identity of the frame that supplied them
- confidence: sure

## Two visible renderers of one container can hide each other's panes from focus
- where: src/react/focus/usePublishGeometry.ts:425 (usePublishGeometry)
- scenario: Mount two sibling views of one container in a focus scope. CSS in the first view hides pane B, and CSS in the second hides pane A. Both have rank 2 because each draws a pane. The newest equal-rank owner publishes its own exclusion of A and only its own rect for B. Geometry reports A unplaced despite its visible wrapper in the first view. The README says a container drawn by two hosts shows whatever either draws.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/geometry-owner.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: exclusivity is decided per container instead of per visible pane
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 7 findings, files read: 5 -->
