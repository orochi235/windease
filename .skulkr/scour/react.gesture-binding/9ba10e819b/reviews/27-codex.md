## Removing a custom handle can leave the container marked as resizing
- where: src/react/affordances.tsx:187 (AffordanceLayer)
- scenario: A custom renderer calls onActive(true) on pointerdown and onActive(false) at pointer release. The host disables affordances or removes the seam before release, and the renderer tears down its pointer listeners with the unmounted handle. The layer prunes armed victims but retains the active ID, so the workspace stays data-workspace-dragging and its descendants stay in resize mode. Removing the handle should clear its activity.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: active IDs are never reconciled with rendered handles
- confidence: sure

## Pressing a grid span handle can move the pane before resizing it
- where: src/react/affordance-hit.ts:31 (raiseOnPress)
- scenario: In a two-column, auto-packed grid with resizable: true and raise: 'click', give both items a two-column span so each takes a row. Press the first item's horizontal span handle to shrink it. The handle affects only that item, so the helper calls store.raise and moves it to the end of childOrder. The grid moves the pane to the other row before the pointer moves. A span resize should start in the pane's current cell.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: function
- cause: single-pane tiled resizes are treated as window raises
- confidence: sure

## A collapsed overflow frame can leave a workspace seam interactive
- where: src/react/Workspace.tsx:204 (measure)
- scenario: Put the sidebar root directly inside a CSS-collapse wrapper with overflow: hidden and shrink that wrapper's width to zero while its fixed-width child stays mounted. The parent content width becomes Infinity for clipping, so the invisible root contributes its full width and the workspace still draws a seam against it. A zero-width clipping frame should contribute zero visible width and leave no pointer target for that seam.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/workspace.ts
- size: function
- cause: a zero-size content box is treated as unbounded and zero main-axis seam endpoints are accepted
- confidence: sure

## Scrolling a clipped workspace pane can turn a small resize into a large shrink
- where: src/react/Workspace.tsx:238 (measure)
- scenario: A horizontally scrolled overflow frame clips the first 80 pixels of an initially 240-pixel fixed-width sidebar, while the boundary with the neighboring root is still visible. Before any size is stored, the core starts the resize at the clipped width of 160. An 8-pixel grow writes 168 as the sidebar's full CSS width, shrinking it by 72 pixels. Clipping should limit the seam's visible hit geometry without changing the size the drag starts from.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/workspace.ts
- size: design
- cause: clipped visible bounds also serve as the pane's resize dimensions
- confidence: sure

## A pane marked collapsed can keep the roving tab stop
- where: src/react/focus/FocusProvider.tsx:263 (recompute)
- scenario: Focus a pane and change a custom strategy's output to mark that pane collapsed while retaining its nonzero bounds, as in the geometry collapse-publication test. The navigation resolver excludes the pane, but the entry calculation tests only the dimensions and keeps that pane at tabIndex 0. The tab entry should move to an eligible visible pane.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: the focused-entry test ignores explicit collapse and placement metadata
- confidence: sure

## Model focus cannot find pane wrappers inside an open descendant shadow root
- where: src/react/focus/domFocusAdapter.ts:16 (focusWrapper)
- scenario: A custom view portals pane wrappers into an open shadow root hosted under FocusProvider. Clicking a control there updates model focus through the composed event path. Selecting another of those panes from the store leaves DOM focus behind because the wrapper lookup searches only the light DOM. The lookup should find an eligible wrapper in the same composed scope used by focusOwner.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts, src/react/focus/FocusProvider.tsx
- size: function
- cause: DOM presentation and event handling use different subtree boundaries
- confidence: sure

## Nested flow geometry can discard the inset between the shell and its placement box
- where: src/react/focus/useFlowGeometry.ts:50 (measure)
- scenario: Render a flow Zone as a strategy-positioned child and give its inner shell a 24-pixel CSS left margin inside the absolute placement box. The flow hook measures that shell, which itself carries data-node, then substitutes the parent's placement origin for the shell's measured origin. The published positions of its children lose the 24-pixel inset, so arrow scoring can disagree with what is on screen. Compose against the outer placement box and keep the shell's measured inset.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: the shell is used as the reference point for a rect owned by its enclosing slot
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
