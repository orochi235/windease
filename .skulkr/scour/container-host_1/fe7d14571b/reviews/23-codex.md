## Drop previews inflate the scrollable area by a viewport
- where: src/container-host/outcome-preview.ts:366 (previewLayout)
- scenario: Preview a split whose new scrolling strip takes the rightmost 100px slot of a 400×250 host and lays out panes totaling 160px wide. A flattened pane ends at x=460. The preview reports overflow.w=460 and React sizes the content to 860px. The correct excess is 60px, so the content should be 460px wide. The same calculation can add an entire viewport of vertical scroll even when the panes fit vertically.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute edges mixed with overflow distances
- confidence: sure

## Changing the flow anchor in a hand-set grid preview leaves the old layout cached
- where: src/container-host/inputs.ts:113 (sameHandDrop)
- scenario: A headless grid host uses `cellAt` on a flowed occupant in a displacing grid and passes the resulting cell to `setPreview`. At the same cursor and cell coordinates, clear the cell's `flowBefore` to request an explicit cell, or retarget it after changing which pane occupies the cell. The first request commits an order insertion before the anchor in the trial, while the explicit-cell request would reserve the cell. The equality check ignores `flowBefore`, so `setPreview` keeps the previous request and its layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted flow anchor in preview equality
- confidence: sure

## Content width can stay stale when a shadow slot is renamed
- where: src/container-host/dom.ts:261 (observeNatural)
- scenario: A content-sized light-DOM pane is assigned to one of two named shadow slots and is measured with `width: 'max-content'`. Swap the slots' `name` attributes so the pane is assigned to the other slot, whose inherited font has wider glyphs at the same line height. With the measured element constrained to the same width and the text still on one line, ResizeObserver has no size change to deliver. The ancestry watcher ignores slot `name` mutations and never switches to the new slot or remeasures the wider intrinsic text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot assignment changes absent from the ancestry observer
- confidence: likely

## A cascading unsplit hides the surviving pane during the drop preview
- where: src/container-host/outcome-preview.ts:183 (drawnAs in previewLayout)
- scenario: In a destination container, an outer auto-unsplit group contains only an inner auto-unsplit group, and that inner group contains panes A and B. Drag A directly into the destination container. The trial dissolves the inner group after A leaves, then dissolves the outer group after the inner group is removed, promoting B to the destination. The preview keys B's rect by the inner group's ID. The destination host still renders the outer group, so it has no element for that rect and the survivor disappears. The rect should be keyed by the outer group's ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection checks only the survivor's immediate published parent
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 4 findings, files read: 6 -->
