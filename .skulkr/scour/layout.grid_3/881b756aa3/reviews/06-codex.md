## A grid preview can show a clipped span under strict cell fit
- where: src/layout/grid/strategy.ts:37 (previewLayout)
- scenario: Call the public grid strategy layout with two columns, drop.cell true, drop.fit 'refuse', and a direct LayoutPreview that inserts a two-column pane at column 1 of an empty grid. The preview returns isPreview true for a pane clipped to one column because it checks only for a placement. cellAt given the same pane and target rejects that fit. The direct preview should reject it too.
- evidence: read
- severity: medium
- size: function
- cause: preview checks placement presence without checking the span
- confidence: sure

## A direct grid reorder preview ignores its insertion index
- where: src/layout/grid/strategy.ts:33 (previewLayout)
- scenario: Call gridStrategy.layout with a three-column grid, items [A, B, C], and preview { insertId: 'C', insertIndex: 0, reorder: true, cursor: { x: 0, y: 0 } }. The grid sets isPreview true but still shows A, B, C because projectGridDrop assumes the source was already spliced whenever its id exists. The public layout contract says an honored preview places C at index 0.
- evidence: read
- severity: medium
- fix: src/layout/grid/drop.ts
- size: function
- cause: existing source mistaken for an already spliced preview
- confidence: sure

## A pixel seam can shrink a resize-locked spanning pane
- where: src/layout/grid/seams.ts:237 (trackSeams)
- scenario: Use a 102px-wide grid with tracks.cols [50, 112, 50], gap -60, and one resize-locked pane spanning all three columns. The seam after the middle track can vary that track from 8px to 112px. The pane is 112px wide at both endpoints, so the seam omits it from affects and stays enabled. Dragging the track to 60px makes the pane 60px wide. The lock should prevent that change.
- evidence: read
- severity: low
- size: function
- cause: endpoint sampling misses intermediate pixel-track geometry
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 6 -->
