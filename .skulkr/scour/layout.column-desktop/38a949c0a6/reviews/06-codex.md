## A sparse grid cell allocates storage for every row before it
- where: src/layout/cell-packer.ts:58 (CellMask.write)
- scenario: A spreadsheet-style grid with 4,096 columns and a single item at `cell: { col: 0, row: 1000000 }` has one occupied cell. Reserving it allocates and initializes a mask of about 488 MiB. Each later resize probe that temporarily removes this cell also walks the empty words back to the preceding occupied row. A distant cell should cost storage and probe time in proportion to the cells or rows actually occupied.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: dense row indexing and linear tail trimming
- confidence: sure

## Fixed column counts below one trigger conflicts for options that layout still uses
- where: src/layout/column.ts:81 (columnStrategy.configConflicts)
- scenario: Pass `{ cols: 0, columnWidth: 100, justify: 'end' }` to a 350px-wide column container. Layout ignores the zero count and uses both the 100px column width and the 50px leading offset. The checker reports that the width conflicts with the count and that justification is ignored. The diagnostics should match the active sizing branch or report the count as invalid.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: conflict matching uses primitive type validity instead of the column count domain
- confidence: sure

## Inactive flat options still produce mutually exclusive warnings under an inner config
- where: src/layout/config-check.ts:274 (checkKeys)
- scenario: With `desktopStrategy(columnStrategy)`, use `{ cols: 3, columnWidth: 100, inner: { cols: 4 } }` while migrating flat options. The checker correctly reports that both flat keys are ignored, then also tells the host to choose one of the flat keys. Leaving either flat key cannot affect this layout, and the mutual exclusion diagnostic should apply only in the active inner config scope.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: exclusive conflicts run independently of scope shadowing
- confidence: sure

## Conflict checks skip config keys that contain literal dots
- where: src/layout/config-check.ts:147 (hasValidValue)
- scenario: A custom strategy declares flat numeric keys `'tile.width'` and `cols` and marks them mutually exclusive. Pass `{ 'tile.width': 100, cols: 3 }` to the public config checker. Both names pass key and type validation, but the conflict lookup treats `tile.width` as a property path and misses the flat key. Both passes should resolve the same declared key.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: path splitting precedes exact key lookup
- confidence: sure

## Controls can cover the entire pointer drag band on a narrow desktop window
- where: src/layout/desktop-controls.ts:160 (controlAffordances)
- scenario: Render a 60px-wide window with `drag: true`, the default 22px handle height, and three title controls. The controls fill the full width in 20px squares and render over the drag band. With zero affordance hit padding, the top 20px of the 22px band are blocked. With a 66px window the three 22px controls cover the band exactly. Every point in that 66px title band hits a button instead of the move handle. A window configured for pointer dragging needs a reachable drag region alongside its controls.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: control sizing budgets the entire drag surface
- confidence: sure

## Returning to a zoom rectangle revives its stale restore record
- where: src/layout/desktop-controls.ts:107 (zoomOf)
- scenario: Zoom a 150×90 window to a 400×300 desktop. Use the documented `store.patchPlacement` API to size it to 200×100, then to 400×300 again at the same position. The next zoom click restores the old 150×90 window because the geometry matches the record again. The independent resize should invalidate that record permanently, so the next click starts a new zoom from the current geometry.
- evidence: read
- severity: low
- fix: src/store/patches.ts
- size: design
- cause: geometry equality cannot detect intervening placement writes
- confidence: sure

The listed `src/layout/desktop.ts` is absent from the frozen commit. Commit `40c1a99` split it into `src/layout/desktop/`. The files below are the listed paths present at the frozen commit and read end to end.

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 6 findings, files read: 5 -->
