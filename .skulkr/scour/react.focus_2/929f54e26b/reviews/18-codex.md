## Descendant changes inside a sibling can hide a pane without triggering an update
- where: src/react/focus/surroundings.ts:17 (watchSurroundings)
- scenario: A host beside the focus root toggles a class on its existing child, and a rule such as `.sidebar:has(.editing) + .windease-focus-root [data-node] { visibility: hidden }` hides the panes. This changes neither size nor the root's own subtree. The sibling observation sees only attributes on the sidebar itself, so geometry and the roving tab stop can stay stale.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-watch.ts, src/react/focus/visibility-watch.ts
- size: function
- cause: shallow sibling mutation observation
- confidence: sure

## A placed descendant can grab a slot above its actual container when the shell has been portaled
- where: src/react/focus/placement-scroll.ts:118 (placementSlotBox)
- scenario: A host portals a nested container shell into a different mounted view of the same pane ID. The destination has a matching pane box but no root marker for the store parent that placed the shell. The search still returns that box, and child geometry is translated by the difference between the real parent's published destination and the unrelated view's box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accepting slot matches without finding the placing boundary
- confidence: likely

## Flow geometry misses ancestor resizes that reposition fixed-size panes
- where: src/react/focus/useFlowGeometry.ts:231 (useFlowGeometry)
- scenario: A declarative flow Container inside GeometryProvider has a fixed-size shell and fixed-size panes. A CSS container query reverses the row when an ancestor outside the shell narrows. The shell and panes keep their sizes, and the host resizes the ancestor without a window resize or a DOM mutation. The flow observer watches the shell and pane boxes but never observes ancestor sizes, so useGeometrySource keeps the original positions until forced to refresh.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor resize observation disabled for flow
- confidence: sure

## A layout scroller offsets an absolute slot that escapes its scrolling
- where: src/react/focus/usePublishGeometry.ts:424 (usePublishGeometry)
- scenario: An overlay host registers an inner scroll wrapper as scrollRef, with an absolute placement box whose containing block is the positioned shell outside that wrapper. Scrolling the wrapper 40px leaves the pane fixed relative to the shell. placementScroll recognizes that the wrapper does not hold the slot, but the publisher subtracts layout.visible.y anyway. Focus geometry moves 40px while the pane stays put.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: layout scroll applied without per-slot containment
- confidence: sure

## A shadow slot change leaves visibility observing the old query container
- where: src/react/focus/visibility-watch.ts:104 (watchVisibility)
- scenario: An externally mounted pane changes its slot name from one slot to another in the same open shadow root. The slots sit under different fixed-size CSS query containers. The slot attribute and slotchange refresh visibility once, but do not rerun follow when the pane's set of shadow trees is unchanged. Resizing the new query container later can hide the selected pane through visibility:hidden without updating its roving tab stop.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: size watches follow shadow tree membership instead of composed ancestry
- confidence: sure

## Directional focus in one view can use pane positions from a different focus scope
- where: src/react/focus/useGeometrySource.ts:270 (useGeometrySource.rectOf)
- scenario: Two FocusProviders under one GeometryProvider display the same store, with a responsive row in one and a column in the other. Both render all the same panes. The registry chooses one view's rectangles for those IDs. The other FocusProvider filters candidates to its own wrappers, but its arrow resolver still reads the winning view's coordinates, so Right in the row can find no pane when the column owns the rectangles.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/geometry-owner.ts, src/react/focus/useFlowGeometry.ts, src/react/focus/usePublishGeometry.ts
- size: design
- cause: geometry keyed by store and pane only
- confidence: sure

## A visibility-only hover rule can strand the sole tab stop
- where: src/react/focus/visibility-watch.ts:153 (watchVisibility)
- scenario: A toolbar switches which of two already laid out panes is visible while hovered, using CSS visibility with no transition. The currently tabbable pane becomes hidden and the newly visible pane still has tabIndex -1. Hover causes no mutation, size change, or CSS animation event, so the visibility watcher never moves the tab stop and Tab can skip the layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no invalidation for pointer-driven pseudo-class visibility
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/surroundings.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 7 findings, files read: 6 -->
