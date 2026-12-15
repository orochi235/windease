## A narrow strip can lose every handle for reopening hidden panes
- where: src/layout/strip/handles.ts:85 (revealHandles)
- scenario: A neighbor-resizable strip with overshoot hide has a hidden pane and two visible panes that shrink to 2px each in a 4px viewport. Their single 4px seam spans the whole strip. The reveal allocator returns no handle at all, so a user cannot reopen the hidden pane by pointer or keyboard from the strip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reveal allocation has no fallback when resize seams cover the strip
- confidence: sure

## A zoomed empty container ignores the collapse policy
- where: src/layout/strip/layout.ts:56 (layoutStrip)
- scenario: Zoom a nested strip pane and then remove or hide its last child. A parent configured with collapse() continues giving that empty pane the whole viewport and withholding every sibling. The resulting rect has no collapsed flag even though the drag hit-test still consults the collapse policy.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/layout/strip/drag/dispatch.ts
- size: design
- cause: the zoom shortcut bypasses collapse resolution
- confidence: sure

## Focus succession can select a pane with zero rendered width
- where: src/layout/strip/strategy.ts:59 (shownChildren)
- scenario: A filled strip has a focused pane A, a focusable pane B dragged to the documented 0px placement size, and an open pane C, in that order. Hiding A makes the store choose B as the next shown sibling even though the host's strip still renders B at 0px and C has visible area.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shownChildren checks policy collapse but ignores resolved pane extents
- confidence: sure

## Unplaced mode charges shared panes for a default size they never use
- where: src/layout/strip/row.ts:136 (intrinsicAxis)
- scenario: In a 120px strip with overflowMode unplaced and defaultItemSize 40, place a fixed 90px pane and a hintless pane with share 1. Admission withholds the shared pane because it asks for 40px through the default fallback. The fallback is defined for panes without a share, and the share would occupy the available 30px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the unplaced admission path applies the toolbar fallback to shared panes
- confidence: sure

## A zoomed pane without intrinsic dimensions jumps in size at a quarter turn
- where: src/layout/strip/shape.ts:93 (zoomedStripRect)
- scenario: Zoom a hintless pane in a 400 by 200 viewport and animate its turn to 90 degrees using store.turnTo. Just before 90 degrees the 400 by 200 fallback box is uniformly fitted and the visible footprint is about 100 by 200. On the final frame the code swaps the fallback dimensions and the footprint jumps to 400 by 200.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fallback box changes aspect at the exact quarter turn
- confidence: sure

## Stepping loses filled width when a pane's cap is below its floor
- where: src/layout/strip/step.ts:66 (stepped)
- scenario: In a 48px filled strip, give two hintless panes minSize.w 30 and maxSize.w 24. The unstepped allocator resolves the crossed constraints at their caps and fills the row with 24px each. With step 10 the panes round to 20px each and both are excluded from remainder recovery, even though each can restore 4px within its effective cap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding recovery uses the raw floor and only repairs undersized pixel requests
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 6 findings, files read: 8 -->
