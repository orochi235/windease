## Named grid areas lose their insertion seams on rows outside the painted pane
- where: src/react/dnd/useDropIntentTarget.ts:670 (gridArea)
- scenario: In a strategy-less flow Zone, give a narrow pane a named CSS grid area spanning the first two rows and align it to the area's start so it paints only in the first row. Put another pane in a different column on the second row. A drag over the empty portion of the first pane's area on row two resolves only against the second pane, whereas the same layout expressed with numeric grid lines keeps the spanning pane in both rows. Named computed line values fall back to intersection with the painted rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: named grid lines discarded before area projection
- confidence: sure

## Track counting mistakes spaces inside CSS grid sizing functions for additional tracks
- where: src/react/dnd/useDropIntentTarget.ts:307 (trackSizes)
- scenario: A flow Zone declares `grid-template-rows: repeat(2, minmax(80px, 1fr))`, creates an implicit third row, and uses `grid-row: 1 / -1` on a child. The authored repeat isn't expanded and its three whitespace-separated pieces are counted as three explicit rows. The resolver interprets `-1` as the end of the implicit row and uses that pane's insertion seam there even though its area ends at the second row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whitespace splitting instead of parsing track lists
- confidence: sure

## Stylesheet-defined grids count implicit tracks as explicit in browsers without CSS Typed OM
- where: src/react/dnd/useDropIntentTarget.ts:789 (cssGridTracks)
- scenario: In Firefox, style a flow Zone from a stylesheet with two explicit rows. Put one child at `grid-row: 1 / -1` and another on a third, implicit row. With no `computedStyleMap` and no inline template, the code uses the length of the resolved template, which includes the implicit row, as the explicit count. The spanning child's seam then appears on the third row. CSS negative line numbers are relative to the explicit grid, so this child should only contribute seams on rows one and two.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resolved track count substituted for the explicit track count
- confidence: sure

## A wrapped text node makes split and stack bands cover unpainted space
- where: src/react/dnd/useDropIntentTarget.ts:498 (drawnBox)
- scenario: In a CSS flow Zone with stacking enabled, give a pane `display: contents` and a single text node that wraps to a long first line and a short second line. Hover the second line in the blank space after its text but inside the middle of the text range's overall bounding box. The resolver offers to stack onto that pane. The blank space lies outside every rendered fragment and should resolve by insertion, as it does in a gap between separate painted boxes.
- evidence: read
- severity: medium
- fix: src/element-frame.ts
- size: function
- cause: a union rectangle is treated as a painted fragment
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 4 findings, files read: 6 -->
