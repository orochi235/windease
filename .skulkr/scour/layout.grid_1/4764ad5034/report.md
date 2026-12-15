# layout.grid_1: saturation

Repeated blind reviews of the area `layout.grid_1` (8 files, 987 lines) at the frozen commit
`4764ad5034`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report layout.grid_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   6 |        8 |   8 |   0 |          – |      – |        – | $0.35 |    $0.04 |     2.1 |
|   2 | codex  |       10 |   5 |       14 |  10 |   4 |       20.3 |    6.3 |    30.9% | $0.40 |    $0.05 |     3.8 |
|   3 | codex  |        9 |   3 |       19 |  12 |   6 |       27.0 |    8.0 |    29.6% | $0.37 |    $0.06 |     3.0 |
|   4 | codex  |        7 |   0 |       19 |   8 |   8 |       22.0 |    3.0 |    14.1% | $0.38 |    $0.08 |     2.4 |
|   5 | codex  |        8 |   2 |       21 |   8 |   8 |       24.2 |    3.2 |    12.7% | $0.48 |    $0.09 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        11 |       38 |        5.0 |    4.2 |    10.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                            | where                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------|------------------------------------------------|------:|------:|----------|
| D1  | Unplaced mode drops rows that fit at their minimum height                                                         | src/layout/grid.ts:714 (gridGeometry)          |     2 |     1 | high     |
| D2  | Rows removed for height overflow do not remove spans crossing the cutoff                                          | src/layout/grid.ts:683 (gridGeometry)          |     – |     0 | medium   |
| D3  | Height filtering runs before collapsed rows release their space                                                   | src/layout/grid.ts:707 (gridGeometry)          |     – |     0 | medium   |
| D4  | Cell hit-testing assigns the next track's first pixels to a shut track                                            | src/layout/grid.ts:924 (trackAt)               |     – |     0 | medium   |
| D5  | Capacity rejects a drop that fits after an edge span is clipped                                                   | src/layout/grid.ts:327 (fitsCapacity)          |     – |     0 | medium   |
| D6  | A grid span seam can resize its own panel out of view                                                             | src/layout/grid.ts:1074 (layoutGrid)           |     – |     0 | medium   |
| D7  | A grid span seam can push a visible sibling past the pixel height cutoff                                          | src/layout/grid.ts:1074 (layoutGrid)           |     – |     0 | medium   |
| D8  | The last collapsed track removes a gap that layout still draws                                                    | src/layout/grid.ts:634 (heldAxis)              |     1 |     3 | medium   |
| D9  | A child withheld by the item cap still controls the placed grid's minimum track size                              | src/layout/grid.ts:677 (gridGeometry)          |     – |     0 | medium   |
| D10 | Grid collapse disables span resizing on unrelated open tracks                                                     | src/layout/grid.ts:1083 (layoutGrid)           |     – |     0 | medium   |
| D11 | Space-between alignment stops short when a zero-height row removes a gap                                          | src/layout/grid.ts:728 (gridGeometry)          |     – |     0 | low      |
| D12 | Span bounds are computed with a packing order that ignores pin priority, unlike layout                            | src/layout/grid.ts:1074 (layoutGrid)           |     – |     0 | medium   |
| D13 | Fit orientation picks column count from items that maxItems already excludes                                      | src/layout/grid.ts:302 (resolveDims)           |     – |     0 | medium   |
| D14 | Growing a span through its seam evicts a placed sibling and places a previously unplaced child instead            | src/layout/grid.ts:1074 (layoutGrid)           |     – |     0 | medium   |
| D15 | A collapsed child that spans several tracks renders larger than the rail size it asked for                        | src/layout/grid.ts:610 (heldTracks)            |     3 |     1 | medium   |
| D16 | Removing an oversized lower row for the height cutoff also removes earlier rows that would fit without it         | src/layout/grid.ts:740 (gridGeometry)          |     – |     0 | medium   |
| D17 | A collapsed child's pre-collapse minimum still sizes an open row, which can overflow it                           | src/layout/grid.ts:705 (gridGeometry)          |     – |     0 | medium   |
| D18 | A collapsed child that spans several tracks can lose its collapsed flag on the rect                               | src/layout/grid.ts:1228 (layoutGrid)           |     – |     0 | medium   |
| D19 | Compact drop acceptance undercounts spans that move up from their saved rows, so it accepts drops that do not fit | src/layout/grid.ts:330 (fitsCapacity)          |     – |     0 | medium   |
| D20 | Track justification widens a collapsed spanning child's rail beyond its rail size                                 | src/layout/grid.ts:782 (gridGeometry)          |     – |     0 | medium   |
| D21 | Compact grids can leave available capacity empty after a collision                                                | src/layout/grid-cells.ts:124 (compactCells)    |     3 |     1 | medium   |
| D22 | Same-grid cell preview changes the compacting tie-break order                                                     | src/layout/grid-drop.ts:16 (projectGridDrop)   |     – |     0 | medium   |
| D23 | In a compact grid, an unpinned explicit cell can take the last slot before a pinned item gets it                  | src/layout/grid-cells.ts:84 (reserveCells)     |     1 |     5 | medium   |
| D24 | A flow pin whose span cannot fit leaves a capacity slot empty                                                     | src/layout/grid-cells.ts:95 (reserveCells)     |     – |     0 | medium   |
| D25 | Explicit cells can leave a pinned span with no room even though the pin fits when placed alone                    | src/layout/grid-cells.ts:102 (reserveCells)    |     – |     0 | medium   |
| D26 | A direct cell preview can drop the arriving child's span                                                          | src/layout/grid-drop.ts:19 (projectGridDrop)   |     – |     0 | low      |
| D27 | Grid packing drops legacy span values from layout items that callers build themselves                             | src/layout/grid-cells.ts:39 (clampSpan)        |     – |     0 | low      |
| D28 | Wide and tall auto-balance choose grid dimensions from children that maxItems already excludes                    | src/layout/grid/dims.ts:160 (resolveDims)      |     1 |     3 | medium   |
| D29 | Setting tracks.cols silently disables an explicit row cap                                                         | src/layout/grid/dims.ts:136 (resolveDims)      |     1 |     2 | medium   |
| D30 | An ordinary drop preview can restore the explicit cell it is supposed to clear                                    | src/layout/grid/drop.ts:24 (projectGridDrop)   |     1 |     4 | medium   |
| D31 | Unplaced mode keeps a first row that does not fit the available height                                            | src/layout/grid/geometry.ts:108 (gridGeometry) |     1 |     2 | medium   |
| D32 | A fixed-width column with nothing in it still causes horizontal overflow                                          | src/layout/grid/geometry.ts:197 (gridGeometry) |     1 |     3 | medium   |
| D33 | Traces report explicit cells rejected for pixel size as collisions or as running out of count                     | src/layout/grid/layout.ts:38 (traceCells)      |     1 |     2 | low      |
| D34 | Pixel overflow changes the order of the unplaced list                                                             | src/layout/grid/geometry.ts:73 (gridGeometry)  |     2 |     2 | low      |
| D35 | A column cap can defeat fit's tie break that prefers the narrower grid                                            | src/layout/grid/dims.ts:155 (resolveDims)      |     2 |     1 | low      |
| D36 | Cell hit-testing misses the exposed edge of an overlapping track                                                  | src/layout/grid/axis.ts:213 (trackAt)          |     2 |     2 | low      |
| D37 | Overlap can hide horizontal overflow from the reported extent                                                     | src/layout/grid/geometry.ts:197 (gridGeometry) |     2 |     1 | low      |
| D38 | A child that cannot collapse loses both of its size floors                                                        | src/layout/grid/geometry.ts:63 (gridGeometry)  |     2 |     2 | medium   |
| D39 | A grid drop preview leaves out the incoming child on an ordinary insert                                           | src/layout/grid/drop.ts:23 (projectGridDrop)   |     3 |     1 | medium   |
| D40 | Rounding makes an exact-fit grid hold back its last row as if it overflowed                                       | src/layout/grid/geometry.ts:106 (gridGeometry) |     3 |     2 | medium   |
| D41 | The capacity check rejects a free slot when an existing child has already lost a cell collision                   | src/layout/grid/dims.ts:181 (fitsCapacity)     |     3 |     2 | medium   |
| D42 | A cell drop is accepted for a tracked row span that the grid then hides straight away                             | src/layout/grid/geometry.ts:146 (gridGeometry) |     5 |     1 | medium   |
| D43 | Grid validation reports a row cap as ignored when that cap is actually in effect                                  | src/layout/grid/dims.ts:137 (resolveDims)      |     5 |     1 | low      |
