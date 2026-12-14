## A custom workspace reveal handle cannot reveal its pane through dispatch
- where: src/react/Workspace.tsx:339 (Workspace)
- scenario: Use an overshoot-hide workspace seam and a function-form affordances renderer. Once a root is hidden, activate the custom reveal and send its affordance ID through the supplied dispatch. The workspace dispatcher only handles drag events for ordinary seam IDs, so the pane stays hidden. The built-in renderer reaches commitReveal separately, but the custom renderer receives no equivalent validated commit action.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/workspace.ts
- size: design
- cause: reveal commit bypasses the renderer dispatch API
- confidence: sure

## Zoom drops the workspace's declared layout and paint containment
- where: src/react/Workspace.tsx:359 (Workspace)
- scenario: A host supplies style={{ contain: 'layout paint' }} on a workspace to clip overlapping root content and contain positioning. Zooming replaces that declaration with 'size', removing the clipping and layout containment for as long as a root is zoomed. Zoom sizing should preserve the host's compatible containment modes.
- evidence: read
- severity: medium
- size: function
- cause: zoom replaces the entire contain property
- confidence: sure

## Keyboard navigation runs before React pane handlers can consume the key
- where: src/react/focus/FocusProvider.tsx:342 (FocusProvider)
- scenario: A React pane embeds an editor with an onKeyDown handler that calls preventDefault for F6. The focus provider's native bubble listener runs at its inner div before React's delegated bubble listener at the root. It sees an uncanceled event and switches panes before the editor's handler can reserve the key.
- evidence: read
- severity: medium
- size: function
- cause: native bubble handling precedes React keyboard event delegation
- confidence: sure

## A focused pane mounted after the presentation attempt never receives DOM focus
- where: src/react/focus/FocusProvider.tsx:212 (FocusProvider)
- scenario: The host selects a pane while a Suspense boundary around its Container is still showing a fallback. Both the immediate presentation and the post-commit retry run while its data-node wrapper is absent. The retry consumes the request, and resolving Suspense without another store mutation only publishes geometry and recomputes the tab stop. The pane remains selected in the store while the caret stays on the old pane or body.
- evidence: read
- severity: medium
- size: function
- cause: pending presentation is consumed before a focusable wrapper exists
- confidence: sure

## Pointer presses inside a shadow-root layout are classified as outside
- where: src/react/focus/FocusProvider.tsx:127 (FocusProvider)
- scenario: Put the layout in a shadow root and start a drag from inside the focused pane. At the document listener the pointer event target is the shadow host, outside the provider div. If the gesture removes the focused element and focusout has no related target, the provider clears caret ownership as if the user pressed outside. The unchanged model selection then fails to restore the caret after the move.
- evidence: read
- severity: medium
- size: function
- cause: pointer containment uses the retargeted event target across a shadow boundary
- confidence: sure

## Replacing a workspace seam can transfer an active reveal to a different seam
- where: src/react/RevealHandle.tsx:138 (RevealHandle)
- scenario: Start pulling a hidden sidebar open from the edge of a visible root. While the pointer is held, replace that seam with one connecting the same sidebar to a different visible root on the same side. Workspace keys both reveal buttons by the hidden root ID, and the drag context checks only the store, axis, pane and direction. Releasing over the old grip can show the pane through the replacement seam, using travel accumulated against the old edge.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx, src/workspace.ts
- size: function
- cause: reveal gesture identity omits the workspace seam
- confidence: sure

## Flow geometry stays stale when an enclosing scroller moves a flow root
- where: src/react/focus/useFlowGeometry.ts:75 (useFlowGeometry)
- scenario: Render a CSS-flow root inside a host overflow scroller and read its children through useGeometrySource. Scroll the host vertically without resizing the root or changing the subtree. The child DOM rects move, but the scroll listener is attached to the flow element and only sees scrolls in its subtree. The public geometry source keeps the old positions until a separate refresh, such as a navigation key, forces a measurement.
- evidence: read
- severity: medium
- size: function
- cause: flow measurement listens below the ancestor that scrolls
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 7 findings, files read: 8 -->
