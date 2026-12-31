## A reveal handle on a frozen strip pane can be warped with a different pane
- where: src/layout/warp/map-result.ts:187 (mapResult)
- scenario: In a scrollable horizontal strip with neighbor resize and overshoot hide, hide the middle pane of three while the last pane is sticky. The reveal sits just inside the last pane, so stickTo gives it that pane's sticky inset, but revealHandles records the preceding visible pane as its reveal anchor. Hover over the sticky pane with swell active and a reach that scales it more than its neighbor. Warp uses the preceding pane's frame for the reveal rectangle and looks for a sticky inset on that same pane. The reveal no longer preserves its position and width relative to the frozen surface that carries it.
- evidence: read
- severity: medium
- fix: src/layout/strip/handles.ts
- size: function
- cause: reveal projection owner differs from sticky owner
- confidence: sure

## Unplaced geometry channels can attach to the wrong pane when flat bounds coincide
- where: src/layout/warp/map-result.ts:287 (mapResult)
- scenario: A custom strategy emits pane-attached channel rectangles for two placed groups and repeats each group's band for its unplaced items, as stack does. Both groups use the same declared channel keys and share a flat band rectangle, but have panes at different depths. Tilt projects the placed groups' bands differently. Every unplaced item inherits whichever pane was visited last, so reversing placement iteration can move a hidden item's band even though its group did not move.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/stack.ts
- size: design
- cause: implicit channel owner keyed only by rectangle coordinates
- confidence: sure

## A split grid divider can lose most of its band in a sparse overlapping row
- where: src/layout/warp/map-result.ts:238 (mapResult)
- scenario: Use a tilted three-column grid with resizable column tracks, 100px rows and a -20px gap. Put a cell beside the first divider in row 0 and put a cell only in column 3 in row 1. The first divider still has a full row-1 band, but gridBandOwner picks the row-0 cell because its 20px overlap is the only one among that divider's neighbors. paneSpan clips the entire row-1 hit target to that 20px intersection instead of projecting the full band where no neighboring cell owns it.
- evidence: read
- severity: medium
- size: function
- cause: partial cross-track overlap treated as band ownership
- confidence: sure

## Nonlinear inversion uses the visible slice midpoint instead of the shared divider position
- where: src/layout/warp/swell.ts:321 (invertAffordance)
- scenario: Drag a slice of a shared strip divider after a pane has been resized to zero and the strip has split the overlapping handles. The host measures the grab offset from the common divider position using seamSlice. Swell instead anchors its inverse to the slice midpoint, so within the falloff it converts the divider proposal at the wrong point of the nonlinear curve. Tilt makes the same error for vertical slices.
- evidence: read
- severity: low
- fix: src/layout/warp/tilt.ts, src/layout/warp/compose.ts
- size: function
- cause: inconsistent anchor for sliced divider geometry
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 4 findings, files read: 5 -->
