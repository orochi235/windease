## A pane retains its inherited display after switching away from flow
- where: src/react/measure.tsx:63 (MeasuredContent)
- scenario: A content-sized preset pane that is itself a flow container renders with a flex shell, then switches its child layout to a placed strategy while remaining content-sized in its parent. PresetShell keeps the same MeasuredContent box and turns inheritLayout off. The box keeps the inline display: inherit written by the previous layout effect, so it continues inheriting the shell's display instead of returning to the ordinary measurement box.
- evidence: read
- severity: medium
- size: function
- cause: Imperative display write has no cleanup
- confidence: sure

## Reassigning a shadow slot leaves placed focus geometry at the old scroll offset
- where: src/react/focus/usePublishGeometry.ts:219 (usePublishGeometry)
- scenario: A placed child is projected through a shadow host with named slots inside two already-scrolled wrappers. Changing the child's slot attribute moves it between those wrappers without changing any strategy rect or emitting a scroll event. scrolledSlots would compute the new offset, but the observer ignores slot and name changes and never listens for slotchange, so the registry keeps the old navigation position until an unrelated refresh.
- evidence: read
- severity: medium
- size: function
- cause: Slot reassignment is missing from geometry invalidation
- confidence: sure

## A sticky slot drifts along the wrong screen axis under a rotated scroller
- where: src/react/focus/usePublishGeometry.ts:121 (scrolledSlots)
- scenario: A placed pane sits inside a top-sticky wrapper in an intervening scroller rotated 90 degrees with CSS. Scrolling down after the wrapper sticks leaves its visible horizontal position fixed. placementScroll converts the local vertical scroll into a screen-x delta, but scrolledSlots uses stickyY to take only the measured screen y. Publication still subtracts the screen-x delta, so the pane's reported horizontal position drifts as the user scrolls.
- evidence: read
- severity: low
- size: function
- cause: Local sticky axes are treated as screen axes
- confidence: sure

## A layout inside closed disclosure content can take focus geometry from a visible view
- where: src/react/focus/usePublishGeometry.ts:51 (isConcealed)
- scenario: Render a root container in a visible view and mount a second view of the same root inside the content of a closed HTML details element. The closed details element and the container can both have computed display other than none and visibility visible even though the container has no rendered box. The closed view can claim ownership and publish a zero-size root and projected child rects, overwriting the live view's geometry. A registry refresh still treats the closed view as eligible.
- evidence: read
- severity: medium
- size: function
- cause: Eligibility checks authored visibility but misses boxes suppressed by closed details
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 4 findings, files read: 5 -->
