## Tilted floating tears use a different height for placement and drawing
- where: src/layout/warp.ts:1722 (warp float.place)
- scenario: Float a tab into warp(floatingStrategy(stripStrategy), [tilt({ tilt: 1 })]) with a known viewport and no size override, as permitted by floatNode. Give the tab a preferred height of 80px and a carried placement.size.h of 160px from an earlier strip resize. Warp inverts the requested corner using the 160px height from itemSize. Floating draws the pane at 80px via sizeOf, so its top-left misses the requested drop point even when no clamp applies.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout-types.ts
- size: function
- cause: float inversion uses generic size precedence
- confidence: sure

## Tilted grid targets the lower row before the cursor reaches it
- where: src/layout/warp.ts:1786 (pointOnCell)
- scenario: Lay out a 200×200 grid with two 100px columns and two 100px rows, one pane at the first cell, zero gap, and tilt 1 at the default horizon. The upper row draws down to about y=83 and the empty lower row's projected frame starts at y=100. Drop at (100, 90). No drawn pane or row frame contains the point, but the global inverse gives y≈107, inside the second flat row. The lower row becomes the drop target before its drawn top edge. The gap should follow the preceding row if treated as a grid gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global inverse fallback after projected row miss
- confidence: sure

## Warp discards explicit overflow reported by a moving custom pass
- where: src/layout/warp.ts:1530 (compose)
- scenario: A custom Pass shifts its panes by 10px within the viewport and reports an extra 40px of scrollable content for a trailing margin in its returned LayoutResult. Its inverse translates back by 10px and it leaves affectsOverflow unset. Warp calls the pass but takes overflow only from the original result and the change in placement bounds, then strips the pass's overflow before returning. The intended trailing scroll extent disappears even though the pass affects content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: placement-only overflow recomputation
- confidence: sure

## Tilted sticky cells can overlap when a frozen column spans rows
- where: src/layout/warp.ts:517 (mappedSticky)
- scenario: Freeze two grid columns on x. Put separate cells in the first column's top and bottom rows, and a single two-row cell in the second column. With tilt enabled, the first column's bottom cell draws wider than its top cell. Scroll until both columns stick. The second column's spanning cell takes its inset adjustment exclusively from the top row, so its left edge overlaps the wider first-column cell in the bottom row. Frozen columns should stack across both rows occupied by the span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spanning inset uses only its first cross-axis lane
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 4 findings, files read: 3 -->
