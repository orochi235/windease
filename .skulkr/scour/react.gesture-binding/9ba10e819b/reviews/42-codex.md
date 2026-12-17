## A hidden Suspense subtree keeps a reveal's pointer listeners and active state
- where: src/react/RevealHandle.tsx:298 (RevealHandle)
- scenario: Start and arm a reveal in a layout inside a revealed Suspense boundary, then let the boundary show its fallback while the pointer is held. The gesture hook cancels on layout-effect cleanup, but RevealHandle leaves its window release listener and held pointer intact until passive unmount, which does not happen when Suspense hides retained content. At minimum the owner stays in resize mode until a release or other cancellation arrives. The hidden handle should release the pointer, remove its listeners, and clear the active flag as soon as its layout effects disconnect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer teardown tied to passive unmount
- confidence: sure

## A rotated workspace sizes its zoomed root from projected axis lengths
- where: src/react/Workspace.tsx:163 (measureZoomFrame)
- scenario: Put a workspace under a CSS rotation, with the zoomed root positioned against the workspace itself. The workspace's padding box and root share the same layout coordinate space, so the root should start at its padding-box origin. The code builds a screen point from the bounding box and independent axis scales, then inverts the full transform for that point. With a quarter turn the bounding-box top-left is a different corner of the padding box, so the root starts at the wrong local offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis-aligned origin used for a rotated box
- confidence: sure

## Undistributed shadow host children can be selected as pane focus targets
- where: src/react/focus/domFocusAdapter.ts:96 (isVisibleFocusTarget)
- scenario: A custom pane host attaches an open shadow root without a slot for the light-DOM pane wrapper, while another wrapper for that pane is rendered in the shadow tree. The DOM search examines light DOM first, and the visibility predicate accepts the undistributed wrapper because its computed display and ancestor display can all be visible. The adapter calls focus on a wrapper with no rendered box, leaving keyboard focus behind instead of finding the rendered wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility check ignores slot distribution
- confidence: sure

## An inert toggle on a flow pane leaves its published rectangle in the registry
- where: src/react/focus/useFlowGeometry.ts:126 (useFlowGeometry)
- scenario: A host sets inert on a mounted flow child while a modal is open. Inert preserves the child's dimensions and the host can set it directly without re-rendering the measuring component. The measurement would reject the inert child, but the observer omits inert and no resize or scroll is required, so geometry consumers keep seeing it until an unrelated refresh. Removing inert can likewise leave its rectangle absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete mutation attribute filter
- confidence: sure

## Scrolling a root's shadow frame leaves the workspace seam at its old position
- where: src/react/Workspace.tsx:542 (Workspace)
- scenario: Portal a WorkspaceRoot into a scrollable frame inside an open shadow root under the workspace, as the workspace tests already do for a root inside an open shadow tree. Scroll the frame without resizing it or changing React props. The root moves and its visible clip can change, but the frame's scroll event stays inside the shadow root. The workspace's scroll listener never remeasures, so the seam remains drawn and clickable at its old position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observation stops at the workspace wrapper
- confidence: sure

## A pane can lose its only tab stop when an outside ancestor becomes visible again
- where: src/react/focus/FocusProvider.tsx:377 (FocusProvider)
- scenario: A host applies visibility:hidden to an ancestor outside FocusProvider, then changes model focus while the layout is hidden. The store notification recomputes the tab entry and finds no visible pane, so every pane gets tabIndex -1. Removing that visibility rule keeps the same geometry and changes only an ancestor outside the observed subtree. The tabs stay unreachable until some unrelated update triggers recomputation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility observer excludes ancestors of the provider
- confidence: sure

## A delayed keyboard reveal can steal focus after Tab within an open shadow root
- where: src/react/RevealHandle.tsx:162 (revealAndFocus)
- scenario: Mount the layout inside an open shadow root and use a throttled store. Activate a reveal by keyboard, then Tab to an ordinary button in the same shadow root before the reveal publishes. That move does not change the store's focus and its focusin is not delivered to the document because both endpoints retarget to the same host. The reveal retry survives and transfers focus into the newly visible pane, overriding the later Tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal cancellation observes focus only at the document
- confidence: sure

## Keyboard reparenting can refuse a visible destination because it finds a withheld copy first
- where: src/react/focus/FocusProvider.tsx:454 (FocusProvider)
- scenario: Render the same destination root in two workspace views under one focus binding, with the earlier copy withheld by workspace zoom and the later copy visible. A Shift+Arrow across to the visible destination can resolve using its published geometry. The final destination check takes the first matching wrapper or workspace root, sees the withheld marker and abandons the move. The guard should accept the visible destination that made the move eligible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first DOM match used for the destination visibility check
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 8 findings, files read: 9 -->
