## A sibling's descendant can hide a pane without triggering a visibility refresh
- where: src/react/focus/surroundings.ts:16 (watchSurroundings)
- scenario: Place a FocusProvider next to a toolbar and use `.toolbar:has(button[aria-expanded="true"]) + .windease-focus-root .pane { visibility: hidden }`. Toggle the existing toolbar button's ARIA attribute. The selector hides the pane without changing any box size, but only the toolbar itself is observed, so the provider can leave its roving tab stop on the hidden pane.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-watch.ts, src/react/focus/visibility-watch.ts
- size: design
- cause: sibling observation stops at the sibling element
- confidence: sure

## Fixed placement slots inherit the shell's origin even when fixed to the viewport
- where: src/react/focus/placement-scroll.ts:94 (placementScroll)
- scenario: A custom placed renderer draws its absolute slot with `position: fixed` and layout coordinates as its insets, inside an untransformed shell offset from the viewport origin. A slot at left 20px draws at viewport x=20, but the ancestor walk finds no basis before stopping at the shell and publication projects x=20 relative to the shell instead. Directional navigation scores the pane at the wrong position.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: escaped slots fall back to the shell frame
- confidence: sure

## A placed shell loses its own scroll when an outer element supplies scrollRef
- where: src/react/focus/usePublishGeometry.ts:425 (usePublishGeometry)
- scenario: Put a placed Container in an outer scrolling dock passed as `scrollRef` and give the Container itself an overflowing viewport with `overflow: auto`. Scroll the Container's own box by 30px while leaving the dock still. Its children move by 30px, but geometry adds the shell's scroll to the input to `frame.toScreen`, which subtracts the same scroll. Published positions stay at the unscrolled coordinates.
- evidence: read
- severity: medium
- size: function
- cause: shell scroll is canceled even when a different element supplies layout scroll
- confidence: sure

## Hover can hide the layout's only tab stop without updating it
- where: src/react/focus/visibility-watch.ts:153 (watchVisibility)
- scenario: While no pane is focused, use `.windease-focus-root:has(.pane-toolbar:hover) .first-pane { visibility: hidden }` to hide the first pane when the pointer is over a tool in a different pane. Hovering changes neither attributes nor sizes and need not run a transition. The first pane keeps tabIndex 0 and the remaining panes stay at -1, so Tab skips the layout while the pointer is there.
- evidence: read
- severity: medium
- size: function
- cause: visibility observation omits pointer-driven selector changes
- confidence: sure

## Flow geometry can retain old coordinates after a stylesheet edit
- where: src/react/focus/useFlowGeometry.ts:231 (useFlowGeometry)
- scenario: Mount a flow Container with GeometryProvider and read it through the public useGeometrySource hook, without mounting FocusProvider. Change the media attribute of a loaded stylesheet link in the document head to enable a rule that translates one pane horizontally without resizing it or starting a transition. The pane moves, but the link sits outside the geometry hook's observation targets, so rectOf keeps returning the old position.
- evidence: read
- severity: low
- fix: src/react/focus/geometry-watch.ts
- size: function
- cause: geometry observation has no stylesheet invalidation
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/surroundings.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 6 -->
