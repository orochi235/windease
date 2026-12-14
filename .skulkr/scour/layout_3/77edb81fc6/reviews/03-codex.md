## Span reach scans the unused row capacity of a sparse resizable grid for each pane
- where: src/layout/grid-room.ts:31 (gridRoom)
- scenario: Configure a grid with `cols: 10`, `maxRows: 100000`, `cell: { h: 20 }`, and `resizable: true`, and lay out 100 ordinary one-cell panes. The reach probes rebuild `fillH` through all 100,000 rows for each pane, including the 99 probes where the remaining panes all have height 1 and the fill of any vertical run is simply its length. This adds about 10 million table iterations and 40 MB of cumulative typed-array allocations to one layout. The free tail should be handled without building a dense height table for this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dense fill table sized to the configured cap
- confidence: sure

## Files read

src/layout/grid-room.ts

<!-- done: 1 findings, files read: 1 -->
