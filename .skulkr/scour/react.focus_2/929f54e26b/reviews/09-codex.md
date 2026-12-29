## An unslotted flow pane loses its rect without being reported as unplaced
- where: src/react/focus/useFlowGeometry.ts:51 (flowPaneElements)
- scenario: A flow container renders a registered pane through an open shadow host. Rename the receiving slot while leaving the pane mounted. Traversal switches to the shadow tree and never visits the now-unslotted pane, so measurement removes its rect but leaves its placement unknown. The placed geometry path visits the leftover light children and reports this same condition as unplaced.
- evidence: read
- severity: medium
- size: function
- cause: flow walk skips undistributed light children and displaced slot fallback
- confidence: sure

## Disconnecting a flow shell can withdraw an exclusion without notifying geometry subscribers
- where: src/react/focus/useFlowGeometry.ts:118 (measure)
- scenario: A mounted flow view has a display:contents root and one CSS-hidden child. It owns the child's exclusion and has published no rects. Detach its DOM host without unmounting React, as when moving a host between mount points. Measurement drops the share and removes the exclusion, but clear has no rect to remove and never commits. Subscribers keep the old placement answer until a later geometry change.
- evidence: read
- severity: medium
- size: line
- cause: exclusion change discarded before rect-only commit check
- confidence: sure

## A nested portalled pane can disable subtree observation for its outer pane
- where: src/react/focus/visibility-watch.ts:73 (watchVisibility.follow)
- scenario: Two registered panes are portalled outside the focus root, with one nested inside the other and registered after it. Observing the inner pane's ancestors with attributes-only options replaces the outer pane's subtree observation. Toggling a class on an inner wrapper elsewhere in the outer pane can hide its active input without triggering the focus visibility refresh.
- evidence: read
- severity: medium
- size: function
- cause: repeated MutationObserver registration replaces broader options
- confidence: sure

## A one-axis sticky correction picks up movement on the other axis under skew
- where: src/react/focus/usePublishGeometry.ts:522 (usePublishGeometry)
- scenario: A placed pane under skewY(45deg) has a top-only sticky wrapper. While its live slot settles horizontally toward the strategy destination, a 20px local x discrepancy becomes a (20px, 20px) screen discrepancy. The dot product with the screen y direction reads 20px of vertical sticky movement even when the local y discrepancy is zero, so the focus rect leaves its intended track. The correction should isolate the sticky axis in the transformed basis.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/placement-scroll.ts
- size: function
- cause: orthogonal projection used for a skewed coordinate basis
- confidence: sure

## An unchanged flow element can become a pane without being observed for resizes
- where: src/react/focus/useFlowGeometry.ts:234 (measureChildren)
- scenario: Render a flow container with a consumer-owned overlay element carrying data-node for a pane registered later. Registration makes the element eligible without changing its DOM. The React commit calls measure and publishes its rect, but the ResizeObserver still lacks the element. A later image load that changes the pane's height inside the fixed-size shell leaves its rect stale until another refresh.
- evidence: read
- severity: low
- size: function
- cause: published membership changes refresh rects but leave the DOM observation set stale
- confidence: sure

## Container-query visibility changes can leave the roving tab stop stale
- where: src/react/focus/visibility-watch.ts:55 (watchVisibility.follow)
- scenario: In a fixed-size layout shell, a pane is always the same size but sits inside an inline-size query container that shares space with an expanding sibling. A container query makes the pane visibility:hidden when the query container narrows. If the sibling expands when its image loads, the window, shell and pane keep their sizes, no observed attribute changes, and there need be no CSS transition. The focus watch never refreshes the entry point when the current tab stop becomes hidden.
- evidence: read
- severity: medium
- size: function
- cause: visibility watch listens for viewport resize but lacks a size signal from nested query containers
- confidence: sure

## A DOM-only transform between a layout shell and its slot is missing from the focus rect
- where: src/react/focus/usePublishGeometry.ts:508 (usePublishGeometry)
- scenario: Render a placed pane through a container overlay that wraps its placement box in a div with translateX(100px). The DOM shows that pane 100px to the right of its strategy position. Geometry projects through the shell frame and subtracts any intervening scroll but never includes the wrapper translation. Arrow navigation scores the pane at its old x coordinate even after a fresh measurement.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/placement-scroll.ts
- size: design
- cause: slot path accounts for scroll and sticky position but drops intervening CSS transforms
- confidence: sure

## A display:contents flow group excludes its visible child panes from navigation
- where: src/react/focus/useFlowGeometry.ts:127 (measure)
- scenario: A DOM-flow zone contains a recursive group whose marked wrapper uses display:contents so its visible pane descendants participate in the surrounding CSS layout. The visibility check marks the group unplaced before reaching the empty-box branch. Navigation then refuses to recurse into the group even though its descendants have measured rects. An empty wrapper that draws its descendants should remain unmeasured.
- evidence: read
- severity: medium
- size: line
- cause: visibility check rejects boxless wrappers before measuring them
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 8 findings, files read: 5 -->
