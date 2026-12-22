## Floating corner drags select targets using the unscrolled geometry of frozen panes
- where: src/layout/floating.ts:672 (floatingStrategy.reduce)
- scenario: Wrap a scrollable grid with a sticky header and enable snapToPanes. After scrolling, drag an unsnapped floating panel to the visible header's corner. Corner snapping compares its proposed origin with the header's unscrolled rectangle, so it can miss the visible corner or snap to the header's old location. Fill snapping already uses the viewport and sticky insets to hit-test the displayed panes.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: corner hit-testing uses logical pane rectangles
- confidence: sure

## Renaming a default-position floating child to an inherited object key loses its seed
- where: src/layout/floating.ts:621 (floatingStrategy.renameChild)
- scenario: Call the rename hook for a floating child with no stored position, using `constructor` as the replacement ID. The ordinary object returned by renamePositions inherits a non-null constructor, so the promised seed is never stored. The replacement then follows later changes to defaultAnchor instead of retaining the position seeded on replacement.
- evidence: read
- severity: low
- fix: src/layout/floating.ts
- size: line
- cause: inherited property mistaken for saved position
- confidence: sure

## Forwarded grid admission drops the container's displacement policy
- where: src/layout/forward.ts:356 (forwardInner.canAccept)
- scenario: Configure floating(grid) with a nested compact grid and outer `drop.cell: 'displace'`. A tiled arrival that needs to displace an existing cell is assessed by cellAt with the outer policy, but the admission check passes only the nested config to grid.canAccept. Its bounded compact capacity check can refuse the drop that cellAt found room for.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: line
- cause: drop configuration forwarded to cell lookup only
- confidence: sure

## Floating's nested grid can lay out a drop with a different collision policy from its cell probe
- where: src/layout/floating.ts:482 (floatingStrategy.compose)
- scenario: Use floating(grid) with nested grid options, compact up, and outer `drop.cell: 'displace'`. The cell probe forwards the displace rule, but the grid's layout receives only the nested options. When a drag targets an occupied cell, the tiler can push the arrival below the incumbent even though the probe offered the cell on the basis that the arrival would take it.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: line
- cause: nested layout drops the shared drop policy
- confidence: sure

## Mirrored grid span drags start from the reflected span value
- where: src/layout/frame-fields.ts:324 (carryEvent press handler)
- scenario: Put a grid with divided rows inside a desktop mirrored vertically via iconFrom. Grab the span handle of a bottom-edge grid item whose span is 1 and whose permitted range is 1–3. AffordanceHandle records the reflected value 3 as the press baseline. The event carrier reflects the pointer but passes that 3 through to grid resizing, so a small first move can jump the span toward 3 instead of starting at 1.
- evidence: read
- severity: medium
- fix: src/layout/frame-fields.ts, src/layout/forward.ts
- size: function
- cause: press baseline stays in the mirrored bounds coordinate system
- confidence: sure

## Floating layout ignores the collapsed size of an empty container
- where: src/layout/floating.ts:140 (sizeOf)
- scenario: Give a 300×200 floating group a collapsePolicy that returns a smaller size when its last child leaves. The host projects that answer into LayoutItem.collapse. Floating keeps drawing and snapping the group at 300×200 because its size resolver reads only the tear record, natural measurement, and preferred size. The concepts guide says the collapse size outranks both size hints while the group is empty.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: collapsed extent omitted from floating size resolution
- confidence: sure

## Inner navigation can suppress arrow movement from a floating sibling
- where: src/layout/floating.ts:596 (floatingStrategy hook composition)
- scenario: Wrap a custom tiler whose navigate hook returns null at the end of each row and for a source absent from its row. Focus a floating pane with a visible neighbor to its right and press Right. The wrapper forwards the floating source to navigate after filtering it out of items. The inner null vetoes geometric navigation for a pane outside the tiler's layer. Desktop filters its own source layer before forwarding this hook.
- evidence: read
- severity: low
- fix: src/layout/floating.ts
- size: function
- cause: navigation ownership checked for items but not for the source
- confidence: sure

## Fill snapping can select a covered pane when tiled depths tie
- where: src/layout/floating.ts:239 (paneAt)
- scenario: Use a custom overlapping tiler that returns equal-depth placements in reverse child order. In the React container the later child paints on top. Drag a float into the overlap and the fill hook chooses the last entry in the placements map, which is the earlier child behind the one the pointer is over.
- evidence: read
- severity: low
- fix: src/layout/floating.ts
- size: function
- cause: map insertion order used as the paint tie-break
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 8 findings, files read: 5 -->
