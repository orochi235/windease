## Flow geometry loses placement exclusions for panes withheld by shadow slots
- where: src/react/focus/useFlowGeometry.ts:51 (flowPaneElements)
- scenario: Rename the named slot that projects a light-DOM flow pane, or fill a slot that was rendering a flow pane as fallback. Both panes remain mounted but stop rendering. The walk skips them, so measurement deletes their rects without adding exclusions. Geometry reports unknown placement instead of false, leaving withheld panes eligible for focus resolution.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: composed traversal omits unslotted light children and inactive fallback children before classifying visibility
- confidence: sure

## An empty node ID drops a pane from flow geometry
- where: src/react/focus/useFlowGeometry.ts:32 (flowPaneElements)
- scenario: The empty node ID used by src/focus/resolve.policy.test.ts is valid. Render that focusable node in a flow container. Its data-node="" marker fails the truthiness check, and its wrapper never contributes a box or CSS-hidden exclusion. The pane should be measured like its siblings.
- evidence: read
- severity: low
- fix: src/react/focus/useFlowGeometry.ts
- size: line
- cause: a truthiness test treats an empty ID as a missing attribute
- confidence: sure

## Removing an exclusions-only flow renderer can leave focus subscribers stale
- where: src/react/focus/useFlowGeometry.ts:302 (useFlowGeometry)
- scenario: A shared flow measurement reports one CSS-hidden pane and no drawable rects. Unmount just that measurement while its owner remains. The teardown withdraws the exclusion, but clear sees an empty rect map and skips registry.commit. Subscribers keep the old focus state until some unrelated publication even though isPlaced has changed.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: cleanup commits only when it removes a rectangle
- confidence: sure

## A skewed sticky pane absorbs motion on the non-sticky axis
- where: src/react/focus/usePublishGeometry.ts:522 (usePublishGeometry)
- scenario: Put a top-sticky slot under a skewY transform and change its layout x while CSS is still transitioning to the new x. Horizontal layout motion also changes screen y under skew. The dot product treats that screen-y difference as vertical stickiness, shifting the published box even though the change was along the non-sticky layout axis.
- evidence: read
- severity: low
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: orthogonal projection onto a sticky axis assumes the transformed axes are perpendicular
- confidence: sure

## A shared renderer can overwrite the frame that produced an exclusion
- where: src/react/focus/usePublishGeometry.ts:440 (usePublishGeometry)
- scenario: An outer and inner renderer for one node share ownership, as in the nested renderer fixture in src/react/Container.root-origin.test.tsx. Let the inner renderer leave out a pane for lack of room and the outer one publish an empty share. A parent-first publication followed by the inner layout effect saves the inner frame, while the reverse order saves the outer frame. In the latter case, removing the sibling that took the room leaves isCurrent true for the excluded pane before React draws again, because the saved frame never recorded it as unplaced.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-owner.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: the last publisher supplies the frame while ownership combines shares from multiple publishers
- confidence: sure

## A nested projected pane can narrow observation of its enclosing pane
- where: src/react/focus/visibility-watch.ts:73 (watchVisibility)
- scenario: A focus root inside a shadow tree contains a slot projecting a light-DOM pane that itself contains another registered pane. Neither pane is physically contained by the root. If the enclosing pane is visited first, it is observed with subtree and childList enabled, then the inner pane's ancestor walk replaces that observation with attributes only. A subsequent attribute change on an ordinary descendant of the enclosing pane, such as one controlling its visibility via :has(), no longer refreshes focus.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: observing the same target again replaces its stronger observer options
- confidence: sure

## A sticky element's own rotation sends its correction along the wrong axis
- where: src/react/focus/placement-scroll.ts:24 (placementScroll)
- scenario: Give the sticky wrapper around a placed pane top: 0 and transform: rotate(90deg), with an untransformed scroller. The browser's sticky adjustment still translates the wrapper vertically in the scroller. Geometry takes the sticky direction from the wrapper's post-rotation matrix and treats it as horizontal, so the pane's published y keeps scrolling after the wrapper sticks.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: the sticky direction includes the sticky element's own transform
- confidence: sure

## Keyboard reorder can use a binding from an enclosing focus scope
- where: src/react/focus/useGeometrySource.ts:134 (allowsSiblingReorder)
- scenario: Render two views of the same container in nested focus scopes with different sort policies. When the keyboard event originates inside the inner view, both registered elements contain it and the outer binding can be newer because layout effects mount child-first. The origin lookup chooses the outer policy without checking its focus scope, so the inner view allows or refuses a move according to the outer view's policy.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: line
- cause: origin-based binding selection ignores the root scope
- confidence: sure

## Files read
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts
<!-- done: 8 findings, files read: 5 -->
