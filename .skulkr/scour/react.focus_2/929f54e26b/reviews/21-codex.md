## Changes inside a sibling can hide a pane without updating focus visibility
- where: src/react/focus/surroundings.ts:15 (watchSurroundings)
- scenario: A host uses `.sidebar:has(.dialog-open) + .workspace [data-node="a"] { visibility: hidden }` and toggles the class on a button inside the sidebar with a DOM listener. The workspace and panes keep their sizes. Only the sidebar's own attributes are observed, so the focus provider keeps the tab stop on A instead of moving it to B when A becomes hidden.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sibling observation excludes descendant mutations
- confidence: sure

## Fixed slots that escape the layout shell are projected from the shell anyway
- where: src/react/focus/placement-scroll.ts:74 (placementScroll)
- scenario: An overlay renderer puts a marked pane at its placement's `left: 10px; top: 15px` with `position: fixed`. Its untransformed layout shell starts at screen (200, 100) and no ancestor creates a fixed containing block. The pane is drawn at (10, 15), but the ancestor walk finds no basis, so publication puts it at (210, 115) on an unscrolled page. Directional navigation then scores it from the wrong location.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: missing viewport basis for fixed slots
- confidence: sure

## Directional focus can use pane positions from another focus scope
- where: src/react/focus/useGeometrySource.ts:270 (useGeometrySource)
- scenario: Under one GeometryProvider and Store, mount two FocusProviders displaying the same container. The first arranges A and B horizontally with CSS flow. The second mounts later and arranges them vertically. The registry supplies the second view's rectangle for each ID even when the key originated in the first view. The caller filters membership by visible elements in the first scope but still uses the second scope's positions, so Right from A can miss B in the horizontal view.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/useFlowGeometry.ts, src/react/focus/usePublishGeometry.ts
- size: design
- cause: rect lookup ignores the focus scope
- confidence: sure

## Nested renderers of the same pane reverse which rect wins during refresh
- where: src/react/focus/usePublishGeometry.ts:430 (usePublishGeometry)
- scenario: An outer renderer and a nested renderer of the same container both draw pane A, with the nested copy inset by 100px. The hooks share one owner, and both pass the per-pane write check. Layout effects publish child first, so the outer rect wins after a React commit. The registry's explicit refresh publishes parent first, so the nested rect wins when keyboard handling refreshes geometry. The same mounted views therefore answer with different coordinates based on the last call.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-owner.ts, src/react/focus/useFlowGeometry.ts
- size: design
- cause: ownership selects a view but does not select between its renderer shares
- confidence: sure

## Native checkbox changes can leave the roving tab stop on a hidden pane
- where: src/react/focus/visibility-watch.ts:153 (watchVisibility)
- scenario: A native checkbox beside a focus root controls `#hide-pane:checked + .windease-focus-root [data-node="a"] { visibility: hidden }`. The user checks it, with A previously the entry pane and B still visible. The checkbox changes its checked property without mutating an attribute, there is no resize or transition, and the visibility watcher ignores native input changes. A remains the registered tab stop and B retains tabindex -1 until another refresh.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: visibility invalidation omits native control state changes
- confidence: sure

## A pane that becomes visible at animation start can remain geometrically unplaced
- where: src/react/focus/usePublishGeometry.ts:240 (usePublishGeometry)
- scenario: A placed pane starts with `visibility: hidden` and has a delayed CSS animation whose first keyframe makes it visible. During the delay the publisher records the pane as unplaced. At animationstart the visibility watcher rescans the DOM, but the geometry watcher waits for animationend, and the pane's size is constant. The old exclusion still removes the visible pane from the focus entry calculation for the duration of the animation unless another refresh occurs.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-watch.ts, src/react/focus/geometry-moves.ts
- size: function
- cause: geometry and focus listen to different visibility event edges
- confidence: sure

## A resized positioning wrapper can leave placed pane geometry stale
- where: src/react/focus/usePublishGeometry.ts:479 (usePublishGeometry)
- scenario: A placed pane's absolute slot lives in an inset relative flex item, as in the positioning-basis fixture. Give that flex item a preceding sibling containing an image without dimensions. When the image finishes loading, it takes space from the flex item and moves the pane, while the fixed-size outer layout shell and the pane's placement dimensions stay unchanged. The publisher discovered the flex item as the slot's basis but passed only shadow boundaries to the watcher, so the basis resize never invalidates the published rect.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: measured positioning bases are omitted from resize observation
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/surroundings.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 7 findings, files read: 6 -->
