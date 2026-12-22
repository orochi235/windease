## A centered pixel seam moves only half the distance requested by the keyboard
- where: src/layout/grid/seams.ts:135 (seamAt)
- scenario: Put two panes in 50px columns in a 200px wide grid with justify 'center' and resizable true. A right arrow whose step is 10px grows the first track by 10px, but the center alignment shifts both columns left by 5px, so the separator moves only 5px. The same 10px pointer movement grows the track by 20px and moves the separator 10px.
- evidence: read
- severity: medium
- size: function
- cause: keyboard deltas bypass rendered-motion inversion for centered pixel tracks
- confidence: sure

## A track separator between two double-sticky panes cannot be grabbed
- where: src/layout/grid/sticky.ts:81 (stickCells)
- scenario: Use a 240px-wide frame with a single row, tracks.cols [80, 80], gap 0, resizable true, and two panes with placement.sticky true. Both panes paint at depth 4 while the separator paints at depth 3. Their adjacent boxes cover the entire 4px separator and the default hit padding, across the only row. The emitted separator can receive keyboard focus but a pointer hits the panes instead. It should remain grabbable between the two frozen columns.
- evidence: read
- severity: medium
- size: function
- cause: every track separator is below every double-sticky pane
- confidence: sure

## A strict cell drop can be previewed with a clipped span
- where: src/layout/grid/strategy.ts:38 (previewLayout)
- scenario: In an empty two-column grid with fill false, fixed 100px cells and drop { cell: true, fit: 'refuse' }, pass gridStrategy.layout a preview carrying a two-column incoming pane and cell { col: 1, row: 0 }. The preview reports isPreview true and draws the pane one column wide. Calling cellAt for the same pane over that column refuses the drop. The explicit cell preview should refuse the same clipped footprint.
- evidence: read
- severity: medium
- size: function
- cause: preview admission checks placement presence without the strict span check
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 6 -->
