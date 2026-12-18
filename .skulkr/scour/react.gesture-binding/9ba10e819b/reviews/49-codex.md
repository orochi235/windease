## Revealing a group with only hidden focusable children leaves a live focus request
- where: src/react/RevealHandle.tsx:201 (revealAndFocus)
- scenario: Keyboard-reveal a nonfocusable group whose only panel is separately hidden. No panel can receive focus, but the panel's capability keeps the request alive. On an idle page the document listeners, mutation observer, and store subscription remain attached indefinitely. If the host shows that panel later without moving the caret, the old reveal request takes focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retry termination counts hidden capabilities as pending focus targets
- confidence: sure

## An explicitly inert ancestor incorrectly excludes panes inside a native modal dialog
- where: src/react/focus/domFocusAdapter.ts:115 (isVisibleFocusTarget)
- scenario: A host opens a native dialog with showModal() from inside an inert application shell and renders its focus-bound workspace inside the dialog. The modal escapes inherited inertness, so its panes can receive DOM focus. Walking past the modal to the shell rejects every pane for navigation and model-to-DOM presentation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inertness check crosses the modal boundary
- confidence: sure

## Scrolling a workspace cannot uncover a seam beyond its initial viewport
- where: src/react/Workspace.tsx:318 (measure)
- scenario: Put two nonshrinking 400px roots side by side in a 300px-wide workspace with overflow-x auto. Scroll right 250px. The boundary is now visible 150px from the left, but remains at x=400 in workspace content coordinates. Both root clips still end at x=300, so arrangement drops the seam even after it scrolls into view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport clipping uses an unscrolled content-coordinate rectangle
- confidence: sure

## A saved custom workspace seam callback can resize a replacement root
- where: src/react/Workspace.tsx:114 (workspaceGestureIdentity)
- scenario: A custom affordance schedules a drag dispatch from a pointer sample. Before it runs, the host replaces a seam endpoint with a new node of the same ID in a single store transaction and keeps the same WorkspaceRoot. The key and binding stay live, so the pending event writes a size to the replacement root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture identity omits endpoint lifecycle identity
- confidence: sure

## A positioned wrapper can escape scrolling that still shifts its published pane geometry
- where: src/react/focus/placement-scroll.ts:14 (placementScroll)
- scenario: Inside a positioned layout shell, put an unpositioned overflow scroller around an absolute wrapper whose containing block is the shell. The wrapper contains a relatively positioned pane slot. Scrolling the intermediate scroller leaves the absolute wrapper and its pane stationary, but placementScroll checks only the slot for absolute positioning and subtracts the scroller's offset. Directional navigation then scores the pane at the shifted location.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute containing blocks are tracked only on the measured slot
- confidence: sure

## Keyboard reveal can select a CSS-hidden descendant in a standalone strip
- where: src/react/RevealHandle.tsx:192 (revealAndFocus)
- scenario: In a strip without a FocusProvider or Workspace, keyboard-reveal a group with two logically visible focusable children, the first mounted under display:none and the second rendered normally. The reveal picks the first child as model focus. The same reveal inside a binding skips that child and chooses the rendered one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: standalone reveal accepts focus candidates without checking their rendered wrappers
- confidence: sure

## Flow geometry keeps listening to the old scroller after a container is re-slotted
- where: src/react/focus/useFlowGeometry.ts:169 (useFlowGeometry)
- scenario: Give a web component two named slots in different scroll frames. Change the slot attribute of a mounted flow container without replacing its element, then scroll its new frame. The slot attribute change can cause one measurement, but the scroll listeners remain on the original composed ancestors. The public geometry source continues returning the old coordinates until an unrelated refresh measures the panes again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: composed ancestry captured only when the element binding attaches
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

<!-- done: 7 findings, files read: 9 -->
