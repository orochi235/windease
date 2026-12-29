## Removing a flow pane's shadow slot leaves its placement status unknown
- where: src/react/focus/useFlowGeometry.ts:51 (flowPaneElements)
- scenario: Render one flow panel through a named shadow slot, then rename the slot so the panel's light-DOM element is no longer projected. The measurement drops its rect but never sees the unassigned element to report it as hidden. The geometry source returns undefined from isPlaced, while the placed path reports false for the same slot change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: traversal drops unassigned light children before checking visibility
- confidence: sure

## Withdrawing a flow share can change exclusions without notifying geometry subscribers
- where: src/react/focus/useFlowGeometry.ts:120 (useFlowGeometry)
- scenario: A flow renderer measures only CSS-hidden children, so it owns an exclusion list and has no child rects. Detaching its DOM shell or removing that flow measurement drops the share and changes the registry's exclusions. The return value of publishExclusions is discarded and clear only commits if it deleted a rect. Subscribers receive no signal for that exclusion change. The same issue occurs in the binding cleanup.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: exclusion changes are omitted from the commit decision
- confidence: sure

## A transform on a sticky element rotates the reported sticky axis
- where: src/react/focus/placement-scroll.ts:25 (placementScroll)
- scenario: A custom slot wrapper uses position: sticky, top: 0 and transform: rotate(90deg) in an unrotated vertical scroll region. The browser still holds the wrapper along the scroll region's vertical axis. The geometry publisher instead projects the measured correction along the rotated wrapper's horizontal axis, leaving the pane at the scrolling strategy Y coordinate when it is pinned on screen.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: sticky direction includes the sticky element's own transform
- confidence: sure

## A nested projected pane can cancel subtree observation of its outer pane
- where: src/react/focus/visibility-watch.ts:73 (watchVisibility)
- scenario: A focus root inside an open shadow tree projects an outer light-DOM pane containing another registered pane. Both are outside root.contains. After the outer pane gets a subtree observation, the inner pane's parent walk observes the outer pane again with attributes only. MutationObserver replaces the options for that target. A class change on an ordinary wrapper between the two panes, or a child-list change on the outer pane, can leave the roving tab stop stale because the shadow tree cannot observe the light-DOM mutation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a narrow observation replaces a broader observation on the same element
- confidence: sure

## Equal-rank views can mark a pane unplaced even though a second view draws it
- where: src/react/focus/usePublishGeometry.ts:424 (usePublishGeometry)
- scenario: Render the same grid in a wide and a narrow Container under one GeometryProvider, mounting the narrow view last. Both show at least one pane and rank 2. The narrow view wins and publishes its exclusions, so a pane drawn only by the wide view loses its rect and isPlaced returns false. Focus navigation can then skip a pane that the README says remains shown when either host draws it. Mounting the same views in the opposite order changes the answer.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-owner.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: equal-rank ownership chooses an entire view by mount order
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 5 -->
