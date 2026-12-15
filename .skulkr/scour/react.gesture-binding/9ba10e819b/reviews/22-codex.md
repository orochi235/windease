## Raising a cascaded window from its affordance moves the window before the drag starts
- where: src/react/affordance-hit.ts:40 (raiseOnPress)
- scenario: Configure desktop with `raise: 'click'`, title dragging and two windows without explicit positions. Press the exposed part of the first window's title band. The handler raises it by reordering the children, so desktop recomputes its cascade slot from index zero to index one and the window jumps by the cascade offset before the pointer moves. The window should come to the front at the position where it was grabbed.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: design
- cause: child order controls both stacking and implicit position
- confidence: sure

## Keyboard reveal can move model focus into an inactive tab
- where: src/react/RevealHandle.tsx:43 (focusRevealed)
- scenario: Hide a workspace root whose stack has two focusable tabs, with the second tab active. Press Enter on the root's reveal button. Both tab nodes can have a visible lifecycle and a focus capability, so the helper focuses the first child even though the stack withholds it. The revealed active tab should receive focus, or focus should stay put if nothing rendered can take it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant search ignores strategy visibility
- confidence: sure

## Grid span handles reorder their pane before resizing it
- where: src/react/affordance-hit.ts:32 (raiseOnPress)
- scenario: In a resizable three-column grid with `raise: 'click'`, `fill: false` and column flow, auto-place three panes in the first column of three rows and grab the horizontal span handle of the first pane. The grid emits a bounded single-child handle, so the tiled-seam exemption misses it. Raising changes child order and thus the pane's row before the first movement. The grip should resize the pane in the cell where the press occurred.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tiled resize exemption omits grid span handles
- confidence: likely

## A descendant shadow root can report model focus that the adapter cannot restore
- where: src/react/focus/domFocusAdapter.ts:16 (focusWrapper)
- scenario: Mount a focusable pane wrapper inside an open shadow root on a host beneath FocusProvider, for example by portaling a Container there. Focusing that wrapper sends a composed focusin, and focusOwner recognizes its data-node. After focus moves to a pane in ordinary DOM, programmatically select the shadow pane again. The adapter searches with querySelectorAll on the provider's light DOM, finds no wrapper and leaves DOM focus on the old pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus lookup and focus adoption traverse different trees
- confidence: sure

## A focused pane can leave a layout with no Tab entry after its wrapper is removed
- where: src/react/focus/FocusProvider.tsx:250 (FocusProvider)
- scenario: Use the supported custom geometry publishers to publish two visible panes, with A selected. Conditionally remove A's wrapper from the FocusProvider subtree while its node and published geometry remain, for example when rendering the same store through independently mounted chrome. The entry calculation only runs on store or registry publications. A remains the roving ID and B stays at tabIndex -1 even after the DOM commit that removed A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab entry depends on DOM membership without observing its changes
- confidence: likely

## Workspace resize writes workspace pixels as CSS pixels on a locally scaled root
- where: src/react/Workspace.tsx:524 (WorkspaceRoot)
- scenario: Put a 200px-wide WorkspaceRoot inside a wrapper scaled to 0.5, with the Workspace itself unscaled, and connect its visible edge to a neighboring root by a seam. Measurement reports its width as 100 workspace pixels. A 10px grow writes roughly 110 to hints.size, then WorkspaceRoot applies that as a 110px CSS width, so the root shrinks to a 55px displayed width. The resized edge should move 10 workspace pixels.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measured and applied dimensions use different coordinate spaces
- confidence: sure

## A workspace seam can remain interactive over a clipped-out root
- where: src/react/Workspace.tsx:198 (measure)
- scenario: Put two side-by-side WorkspaceRoots in an ordinary row, and wrap that row in a shorter overflow-hidden frame within the Workspace. The row itself has visible overflow. Measurement never intersects the roots' rectangles with the outer clipping frame, so the seam is drawn by the Workspace across the clipped-out part of the row. A user can grab the seam where both roots are invisible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipping checks only the immediate parent
- confidence: sure

## Drag handles can sit above a pane whose declared depth is higher
- where: src/react/affordance-hit.ts:97 (hitArea)
- scenario: A custom layout gives an overlapped pane and its drag handle depth -2 and the foreground pane depth 0. The foreground pane wins visually over the back pane, but hitArea leaves the back handle at z-index 1, so dragging the foreground content over that band moves the back pane. The handle should share the depth of its pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handle depth override accepts only values above one
- confidence: sure

## Arrow keys in shadow-hosted editors can navigate away from the editor
- where: src/react/focus/FocusProvider.tsx:282 (onKeyDown)
- scenario: Use an open shadow host as a pane's data-node wrapper and focus a text input in its shadow root. The keydown retargets to the wrapper at the provider. ArrowLeft is handled as pane navigation and prevented when a left-hand pane exists, so the input loses focus instead of moving its caret.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: key binding reads the retargeted event target
- confidence: sure

## An active workspace resize can switch to a different root or axis
- where: src/react/affordances.tsx:311 (AffordanceLayer)
- scenario: Start dragging a workspace seam between A and B that sizes A. While the pointer is held, change that seam to `sizes: 'after'` as part of a responsive layout update. The affordance ID uses only the two endpoints, so React retains the handle, pointer capture and gesture state. Subsequent movement dispatches into Workspace's latest options and resizes B using a gesture begun on A. A seam whose resizing target or axis changes should require a fresh press.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: resize gesture identity omits axis and sizing target
- confidence: sure

## A flow pane's published position goes stale when an ancestor scrolls
- where: src/react/focus/useFlowGeometry.ts:86 (useFlowGeometry)
- scenario: Put a CSS-flow container inside an overflow:auto host outside the container and read its child bounds through useGeometrySource. Scroll the host while the container and child sizes stay the same. The capturing scroll listener on the container sees only itself and its descendants, and neither observer reports the ancestor scrolling. The document-coordinate child rect remains at its pre-scroll position until another operation forces a refresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observation excludes ancestors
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

<!-- done: 11 findings, files read: 8 -->
