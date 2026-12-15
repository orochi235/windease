## Zooming or iconifying a cascaded window moves its move-locked siblings
- where: src/layout/desktop-controls.ts:290 (dispatchControl)
- scenario: Show two unpositioned 100×80 windows A and B in a 400×300 desktop with the default cascade and lock B's move axis. B starts at (24,24). Clicking A's zoom writes explicit coordinates for A, so B becomes the first cascaded window and jumps to (0,0). Iconifying A into an inner strategy causes the same jump through the minimize proposal. B should hold its displayed position, as it does when a title drag takes A out of the cascade.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: control proposals bypass cascade holds
- confidence: sure

## Resize probes repeatedly scan the empty rows above a distant cell
- where: src/layout/cell-packer.ts:78 (CellMask.write)
- scenario: In a resizable, uncapped spreadsheet-like grid with 512 columns, put one ordinary flow item at the top and one explicit cell at row 50,000. The explicit cell's width-reach probe temporarily reserves and clears that cell for each of up to 512 widths. Every clear walks back through about 800,000 empty words to recover the previous occupied extent, so laying out just two items can perform roughly 400 million word checks. A trial should restore its saved occupied extent without rescanning the untouched rows.
- evidence: read
- severity: medium
- size: function
- cause: trial rollback recomputes occupied extent after each erased block
- confidence: sure

## Conflicts under a dotted option-bag name are never reported
- where: src/layout/config-check.ts:202 (hasValidValue)
- scenario: A custom strategy declares a bag named 'pane.main' with a numeric 'width' field and an exclusive relationship between 'pane.main.width' and 'cols'. For config { 'pane.main': { width: 120 }, cols: 3 }, the ordinary field checks accept both values, but the conflict lookup looks for a top-level 'pane' and silently skips the declared conflict. Literal dotted names work when they are leaf keys and should also work as bag names.
- evidence: read
- severity: low
- size: function
- cause: dotted-path resolution only matches literal keys at the end of a path
- confidence: sure

## Grid config diagnostics report a conflict for an inactive maxCols
- where: src/layout/config-check.ts:356 (checkKeys)
- scenario: Configure grid with { tracks: { cols: [40, 96] }, maxCols: 4, maxItems: 6 }. The documented track list fixes the column count, so readDims clears maxCols before checking maxItems and the grid lays out normally. The checker sees no explicit cols key and instead tells the host that maxItems and maxCols are mutually exclusive. It should diagnose maxCols as ignored, like the equivalent explicit two-column config.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts, src/layout/grid/dims.ts
- size: design
- cause: conflict activation only accounts for literal config keys
- confidence: sure

The listed `src/layout/desktop.ts` is absent at the frozen commit. Its successor modules under `src/layout/desktop/` were consulted as call-site context.

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 5 -->
