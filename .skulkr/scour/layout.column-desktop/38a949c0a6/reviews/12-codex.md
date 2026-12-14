## A sparse grid reservation allocates memory for every preceding row
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: A timeline grid uses 96 quarter-hour columns and stores one event at an explicit row around 740,000, using its calendar-day ordinal. Even with one event, reserving its single cell allocates about 8.5 MiB of occupancy words, and every fresh pack repeats the allocation. Occupancy should scale with the cells or rows actually reserved so distant dates do not make an almost empty grid expensive to lay out.
- evidence: read
- severity: low
- size: design
- cause: dense row indexing for sparse reservations
- confidence: sure

## Column width validation accepts zero and silently switches to auto sizing
- where: src/layout/column.ts:76 (columnStrategy)
- scenario: A masonry host uses a measured reference element for columnWidth and gets 0 while that element is hidden. The config checker accepts 0 and layout silently switches to the narrowest item, so the masonry rearranges under an option that cannot actually set a column width. The checker should flag the unusable width while accepting positive fractional widths.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: numeric spec disagrees with the layout's positive-width predicate
- confidence: sure

## Grid config diagnostics say an active row cap is ignored
- where: src/layout/config-check.ts:307 (checkKeys)
- scenario: With grid options cols: 4, rows: 3, maxRows: 2, the checker correctly says rows is ignored because cols is set, then says maxRows is ignored because rows is set. Grid actually uses maxRows as its two-row cap in this branch, so the second message can lead a host to remove the active cap.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: ignored keys can still trigger dependent ignored-key rules
- confidence: sure

## Zoom and restore erase a cascaded window's partially specified position
- where: src/layout/desktop-controls.ts:210 (dispatchControl)
- scenario: A host registers a window with x: 80 and later supplies y through a separate placement patch. Zoom and restore before that y patch clears the original x because the window was cascaded. Applying y: 40 then leaves the window cascading, whereas without the zoom round trip it would move to (80,40).
- evidence: read
- severity: low
- size: function
- cause: zoom records conflate the cascade flag with absence of both stored coordinates
- confidence: sure

## Dragging a shaded zoomed window restores the wrong vertical grip
- where: src/layout/desktop-controls.ts:283 (unzoomForDrag)
- scenario: Set handleSize: 24 and shadeHeight: 12, zoom a window taller than 24 pixels, then minimize it to a shade and drag from six pixels down its title band. The window remains shaded after the drag restores its prior size. The calculation uses 24 for the restored band and places the grip 12 pixels down, on the bottom edge, instead of preserving the six-pixel midpoint of the visible shade.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: grip calculation uses the unshaded height
- confidence: sure

## A desktop title button can cover an entire resize corner
- where: src/layout/desktop-controls.ts:168 (controlAffordances)
- scenario: Enable resizable: true and controls: ['close'] on a 200 × 100 window, with the default end-side controls and a host using affordanceHitPad={0}. The 22 × 22 close button covers the entire 12 × 12 northeast resize corner at the same depth. React paints the click target after the resize handle, so a pointer press on that corner reaches Close instead of starting a northeast resize.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: title buttons and resize corners reserve the same hit area
- confidence: sure

## An ignored key still triggers an exclusive-options warning
- where: src/layout/config-check.ts:301 (checkKeys)
- scenario: A custom strategy declares width and columns exclusive and declares width ignored when auto is set. With auto: true, width: 200 and columns: 3, only columns is effective among the exclusive keys, but the checker still asks the host to choose between columns and width. Suppression currently requires both keys to be ignored.
- evidence: read
- severity: low
- size: function
- cause: exclusion counts suppressed keys whenever any active key remains
- confidence: sure

The listed path `src/layout/desktop.ts` is absent from the frozen commit. The split desktop modules were used only to trace calls from listed files.

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 7 findings, files read: 5 -->
