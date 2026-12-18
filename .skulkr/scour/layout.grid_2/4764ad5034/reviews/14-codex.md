## Bounded grid admission does superlinear work on pointermove
- where: src/layout/grid/strategy.ts:83 (canAccept)
- scenario: Hover a bounded grid of dashboard widgets with explicit two-cell spans. The delegated requestedArea compares each admitted block against all previously claimed spans, taking quadratic work on a grid of non-overlapping blocks. Compact admission also sorts the celled residents and walks their span widths on every hover. The strategy's admission budget is O(items).
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/cells.ts
- size: design
- cause: repeated occupancy checks and ordering in hot admission
- confidence: sure

## Span resize stops at the old column count in an orientation-fit grid
- where: src/layout/grid/resize.ts:35 (spanLimits)
- scenario: In a 300 by 200 grid with orientation fit, resizable enabled, and four unit panes, layout chooses two columns. Give the first pane a three-column span and the fitted layout chooses three columns and two rows with all four panes visible. The original resize handle advertises two as its maximum, so pressing End cannot reach the valid three-column span in one action.
- evidence: read
- severity: low
- fix: src/layout/grid/dims.ts
- size: design
- cause: fixed-column reach applied to orientation-fit layout
- confidence: sure

## The bottom pane's span handle cannot resize it by pointer in a filled grid
- where: src/layout/grid/resize.ts:165 (dispatchGrid)
- scenario: In a 200 by 200 grid with cols 1, resizable enabled, and two unit panes, the bottom pane's height handle offers spans one and two. Both place its bottom edge at y=200 because changing its span recomputes the height of every row to fill the viewport. The distance comparison always keeps the current span, even when the pointer drags far beyond the handle. The same handle can change span by keyboard.
- evidence: read
- severity: medium
- size: function
- cause: pointer snap treats coincident candidate edges as immovable
- confidence: sure

## Shrinking an overlapping row track can remove an already visible pane
- where: src/layout/grid/seams.ts:98 (seamAt)
- scenario: Use one column, two panes, row tracks [60, 60], gap -50, height 100, overflowMode unplaced and resizable enabled. Both rows initially fit from y=0 to y=70. The first seam allows the first track to shrink to 8, which puts the second row at y=-42. The real layout culls the second row and the active seam moves to the end of the only remaining row. The resize preview and bounds project the old two-row tiling throughout and allow a resize that loses an existing pane.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: seam projection holds the surviving row set fixed
- confidence: sure

## Perspective column seams scroll away from sticky heading rows
- where: src/layout/grid/sticky.ts:78 (stickCells)
- scenario: Wrap a resizable tracked grid in a perspective Warp and mark the top row's headings sticky on y. With 20px rows and a large row gap, scroll until the first column-seam band has left the viewport and the next band has yet to reach the heading. The heading stays visible but its width handle disappears. No individual band receives the row inset, even though Warp renders the bands as the handles.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts
- size: function
- cause: missing cross-axis stickiness on row-specific column seam bands
- confidence: sure

## Incoming previews can replace an existing pane when the optional reorder flag is omitted
- where: src/layout/grid/strategy.ts:32 (previewLayout)
- scenario: A direct layout caller previews an incoming pane at index zero in a grid with maxItems 1 and one resident. The caller passes insertItem and leaves the optional reorder flag unset. Layout skips capacity admission, gives the only slot to the arrival, and returns isPreview true. The same incoming preview with reorder false is refused and keeps the resident, which is also what canAccept requires.
- evidence: read
- severity: low
- size: function
- cause: absent reorder flag is treated as a confirmed same-parent reorder
- confidence: sure

## A track seam starts at the wrong cross-axis edge when tracks overlap backward
- where: src/layout/grid/seams.ts:178 (trackSeams)
- scenario: Use tracked columns and two rows with heights [20, 100] and gap -40. The rows cover y=-20 through y=80. The column seam is drawn from y=0 through y=100 because it uses the first row's start and the union's length. This leaves 20 pixels of the second row without a seam and 20 pixels beyond the grid with one.
- evidence: read
- severity: low
- size: line
- cause: mixing first-track origin with union extent
- confidence: sure

## Files read

src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 7 findings, files read: 8 -->
