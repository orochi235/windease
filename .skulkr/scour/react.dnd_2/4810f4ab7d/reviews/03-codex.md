## A full-width first item makes a row-flow CSS grid resolve drops vertically
- where: src/react/dnd/useDropIntentTarget.ts:134 (flowAxis)
- scenario: Use a flow Zone with a two-column CSS grid and a first pane spanning both columns, followed by two ordinary panes. The first two boxes overlap in x only, so the hook infers a vertical main axis. A drop in the second row gets vertical insert bands and horizontal split bands, even though the two panes in that row run left to right.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-pair geometry takes precedence over grid track direction
- confidence: sure

## A frozen grid header can accept a cell drop into a row hidden beneath it
- where: src/react/dnd/useDropIntentTarget.ts:352 (useDropIntentTarget)
- scenario: Enable cell drops on a scrolling grid with a sticky heading in row 0. Scroll until an empty cell in a later row lies under the heading, then drop over the heading. The hook converts the cursor to scrolled content coordinates and immediately returns the underlying empty cell. The heading occupies the visible hit area, so the drop should take the occupied-cell path there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cell lookup bypasses frozen-pane hit testing
- confidence: sure

## A row-spanning grid pane merges separate drop tracks
- where: src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)
- scenario: In a flow Zone with a two-column CSS grid, put A in row 1 column 1, B across rows 1 and 2 in column 2, and C in row 2 column 1. With midpoint insertion, hovering the left half of C should select the seam before C. B extends the first track's cross-axis interval through the second row, so the scan includes A first and returns the seam before A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: track grouping treats a spanning pane's full extent as one track
- confidence: sure

## Overlapping sticky headings can target a pane painted behind the frozen corner
- where: src/react/dnd/useDropIntentTarget.ts:485 (useDropIntentTarget)
- scenario: Use a horizontally scrolling grid with a sticky corner and a heading sticky only on y, in that order, and enable stacking. Scroll the heading under the corner. In the overlapping centre the hook picks the later heading and passes just that rect to the resolver, even though the corner paints above it and should receive the stack intent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sticky hit selection uses iteration order instead of depth
- confidence: sure

## A split shade can appear over the dragged pane's old slot
- where: src/react/dnd/useDropPreview.ts:119 (splitPreviewStyle)
- scenario: Drag one pane over a sibling's split edge with layout preview enabled and a splitConfig whose strip cannot place both panes, such as a small target and overflowMode 'unplaced' with pane sizes exceeding the available extent. The layout adapter falls back to the original placements, including the dragged pane's original slot, and reports isPreview false. The shade still treats the source's old rect as the prospective half and paints away from the pane under the cursor.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: preview mode is treated as proof that preview layout succeeded
- confidence: sure

## The tab model can report a zoomed tab while the stack shows another tab
- where: src/react/dnd/useStack.ts:75 (useStack)
- scenario: Draw a tab strip outside the stack's layout scope. Give the stack activeId A and zoom B, where B is a visible empty container held by the store's collapsePolicy. The stack strategy ignores B's zoom because B is collapsed and displays A. The tab model only checks lifecycle visibility and reports B selected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: out-of-scope fallback omits the layout strategy's collapse check
- confidence: sure

## Whole-pane reorder prevents an inner source from yielding touches to the page
- where: src/react/dnd/useReorderSources.ts:268 (useReorderSources)
- scenario: Put a reorderable group in a container with reorder true. Give the group its own reorder true and touchScroll true, and put both inside a page-level scroller. Swiping a child of the group starts neither a drag nor page scrolling. The inner handler leaves touch to the browser and the outer handler recognizes the nested source, but the outer wrapper's touch-action none still applies to the gesture through the ancestor chain.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: design
- cause: wrapper-wide touch claim extends through independently configured nested grips
- confidence: sure

## An element split shade paints across the pane in front of its target
- where: src/react/dnd/useDropPreview.ts:141 (splitPreviewStyle)
- scenario: In a 160px horizontal strip with overflowMode 'overlap', put two 100px panes A and B at the same depth and use splitPreview="element". Hover the top split band in A's exposed portion. The shade spans all of A's width, including the area hidden by B. Because Container appends the shade after both panes with the same z-index, it tints the overlapping part of B as well.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: design
- cause: shade copies depth but loses its pane's sibling paint order
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
