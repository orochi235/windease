## Grid resize builds a full height table per pane even when its reach stops after one row
- where: src/layout/grid-room.ts:31 (gridRoom)
- scenario: Lay out a resizable grid with `cols: 128`, `maxRows: 100000`, 128 one-cell panes across row 0, one celled pane spanning all of row 1, and 128 flowing panes with heights of 1 through 128 rows. All panes fit within the first 130 rows, and the top-row panes cannot grow past 1×1. Yet the first reach probe for each top-row pane rebuilds a 100,001-entry height table and scans all 128 distinct heights for every entry. Those panes alone account for about 1.64 billion inner-loop iterations during synchronous layout. The resize bounds should be available without tabulating the unused row capacity for each pane.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: design
- cause: dense per-pane knapsack table keyed to the full row cap
- confidence: sure

## Files read

src/layout/grid-room.ts

<!-- done: 1 findings, files read: 1 -->
