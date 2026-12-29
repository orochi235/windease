# layout.grid_1: saturation

Repeated blind reviews of the area `layout.grid_1` (5 files, 987 lines) at the frozen commit
`4764ad5034`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: D107 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.39. `skulkr ledger report layout.grid_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   6 |        8 |   8 |   0 |          – |      – |        – | $0.35 |    $0.04 |     2.1 |
|   2 | codex  |       10 |   5 |       14 |  11 |   3 |       24.1 |   10.1 |    41.9% | $0.40 |    $0.05 |     3.8 |
|   3 | codex  |        9 |   3 |       19 |  13 |   6 |       28.4 |    9.4 |    35.6% | $0.37 |    $0.06 |     3.0 |
|   4 | codex  |        7 |   0 |       19 |  10 |   7 |       24.4 |    5.4 |    22.7% | $0.38 |    $0.08 |     2.4 |
|   5 | codex  |        8 |   2 |       21 |  10 |   8 |       26.0 |    5.0 |    19.8% | $0.48 |    $0.09 |     3.1 |
|   6 | codex  |        9 |   9 |       30 |  19 |   8 |       48.8 |   18.8 |    36.1% | $0.40 |    $0.08 |     2.9 |
|   7 | codex  |        8 |   5 |       35 |  21 |  11 |       52.2 |   17.2 |    33.7% | $0.38 |    $0.08 |     2.2 |
|   8 | codex  |       12 |   4 |       39 |  19 |  15 |       49.5 |   10.5 |    23.9% | $0.42 |    $0.08 |     2.8 |
|   9 | codex  |       10 |   2 |       41 |  20 |  12 |       55.8 |   14.8 |    23.5% | $0.43 |    $0.09 |     2.8 |
|  10 | codex  |        7 |   1 |       42 |  21 |  11 |       60.0 |   18.0 |    23.2% | $0.46 |    $0.10 |     2.7 |
|  11 | codex  |        6 |   6 |       47 |  26 |  11 |       74.9 |   27.9 |    27.9% | $0.43 |    $0.10 |     2.3 |
|  12 | codex  |        6 |   2 |       49 |  25 |  14 |       69.5 |   20.5 |    24.9% | $0.36 |    $0.10 |     1.8 |
|  13 | codex  |        5 |   1 |       50 |  25 |  12 |       74.0 |   24.0 |    24.1% | $0.37 |    $0.10 |     2.0 |
|  14 | codex  |        5 |   1 |       51 |  24 |  14 |       70.1 |   19.1 |    21.8% | $0.45 |    $0.11 |     2.3 |
|  15 | codex  |        6 |   3 |       54 |  27 |  14 |       78.3 |   24.3 |    23.5% | $0.40 |    $0.11 |     2.2 |
|  16 | codex  |        8 |   7 |       58 |  31 |  14 |       90.2 |   32.2 |    26.3% | $0.41 |    $0.11 |     2.6 |
|  17 | codex  |        7 |   1 |       59 |  29 |  17 |       82.3 |   23.3 |    23.5% | $0.43 |    $0.12 |     2.7 |
|  18 | codex  |        9 |   3 |       62 |  31 |  16 |       90.4 |   28.4 |    24.2% | $0.43 |    $0.12 |     2.6 |
|  19 | codex  |        4 |   2 |       64 |  33 |  16 |       96.2 |   32.2 |    25.5% | $0.36 |    $0.12 |     2.1 |
|  20 | codex  |        4 |   4 |       68 |  37 |  16 |      108.6 |   40.6 |    27.9% | $0.36 |    $0.12 |     2.2 |
|  21 | codex  |        6 |   5 |       73 |  41 |  17 |      120.1 |   47.1 |    29.6% | $0.36 |    $0.12 |     1.9 |
|  22 | codex  |        5 |   2 |       75 |  42 |  17 |      124.5 |   49.5 |    29.5% | $0.44 |    $0.12 |     2.8 |
|  23 | codex  |        4 |   1 |       76 |  40 |  20 |      114.3 |   38.3 |    27.1% | $0.34 |    $0.12 |     1.7 |
|  24 | codex  |        4 |   2 |       78 |  41 |  20 |      118.3 |   40.3 |    27.1% | $0.38 |    $0.12 |     1.9 |
|  25 | codex  |        4 |   1 |       79 |  42 |  19 |      123.6 |   44.6 |    27.2% | $0.40 |    $0.13 |     2.0 |
|  26 | codex  |        3 |   1 |       80 |  43 |  18 |      129.4 |   49.4 |    27.4% | $0.42 |    $0.13 |     2.1 |
|  27 | codex  |        4 |   0 |       80 |  41 |  19 |      122.6 |   42.6 |    25.4% | $0.36 |    $0.13 |     1.5 |
|  28 | codex  |        8 |   8 |       88 |  49 |  19 |      148.9 |   60.9 |    29.0% | $0.46 |    $0.13 |     3.6 |
|  29 | codex  |        8 |   1 |       89 |  43 |  26 |      123.3 |   34.3 |    24.0% | $0.43 |    $0.13 |     2.8 |
|  30 | codex  |        6 |   1 |       90 |  43 |  23 |      128.9 |   38.9 |    23.3% | $0.45 |    $0.13 |     2.8 |
|  31 | codex  |        4 |   0 |       90 |  43 |  23 |      128.9 |   38.9 |    22.9% | $0.38 |    $0.14 |     2.1 |
|  32 | codex  |        5 |   1 |       91 |  44 |  21 |      135.7 |   44.7 |    22.9% | $0.47 |    $0.14 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       12.8 |    1.8 |     7.5% |       – |
| all sources | Chao2     |        38 |      107 |       32.0 |   41.2 |    19.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                        | where                                                | first | codex | severity |
|------|-----------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------|------:|------:|----------|
| D1   | Unplaced mode drops rows that fit at their minimum height                                                                                     | src/layout/grid.ts:714 (gridGeometry)                |     2 |     1 | high     |
| D2   | Rows removed for height overflow do not remove spans crossing the cutoff                                                                      | src/layout/grid.ts:683 (gridGeometry)                |     – |     0 | medium   |
| D3   | Height filtering runs before collapsed rows release their space                                                                               | src/layout/grid.ts:707 (gridGeometry)                |     – |     0 | medium   |
| D4   | Cell hit-testing assigns the next track's first pixels to a shut track                                                                        | src/layout/grid.ts:924 (trackAt)                     |     – |     0 | medium   |
| D5   | Capacity rejects a drop that fits after an edge span is clipped                                                                               | src/layout/grid.ts:327 (fitsCapacity)                |     – |     0 | medium   |
| D6   | A grid span seam can resize its own panel out of view                                                                                         | src/layout/grid.ts:1074 (layoutGrid)                 |     – |     0 | medium   |
| D7   | A grid span seam can push a visible sibling past the pixel height cutoff                                                                      | src/layout/grid.ts:1074 (layoutGrid)                 |     – |     0 | medium   |
| D8   | The last collapsed track removes a gap that layout still draws                                                                                | src/layout/grid.ts:634 (heldAxis)                    |     1 |     1 | medium   |
| D9   | A child withheld by the item cap still controls the placed grid's minimum track size                                                          | src/layout/grid.ts:677 (gridGeometry)                |     – |     0 | medium   |
| D10  | Grid collapse disables span resizing on unrelated open tracks                                                                                 | src/layout/grid.ts:1083 (layoutGrid)                 |     9 |     1 | medium   |
| D11  | Space-between alignment stops short when a zero-height row removes a gap                                                                      | src/layout/grid.ts:728 (gridGeometry)                |     – |     0 | low      |
| D12  | Span bounds are computed with a packing order that ignores pin priority, unlike layout                                                        | src/layout/grid.ts:1074 (layoutGrid)                 |     – |     0 | medium   |
| D13  | Fit orientation picks column count from items that maxItems already excludes                                                                  | src/layout/grid.ts:302 (resolveDims)                 |     – |     0 | medium   |
| D14  | Growing a span through its seam evicts a placed sibling and places a previously unplaced child instead                                        | src/layout/grid.ts:1074 (layoutGrid)                 |     – |     0 | medium   |
| D15  | A collapsed child that spans several tracks renders larger than the rail size it asked for                                                    | src/layout/grid.ts:610 (heldTracks)                  |     3 |     1 | medium   |
| D16  | Removing an oversized lower row for the height cutoff also removes earlier rows that would fit without it                                     | src/layout/grid.ts:740 (gridGeometry)                |     – |     0 | medium   |
| D17  | A collapsed child's pre-collapse minimum still sizes an open row, which can overflow it                                                       | src/layout/grid.ts:705 (gridGeometry)                |     – |     0 | medium   |
| D18  | A collapsed child that spans several tracks can lose its collapsed flag on the rect                                                           | src/layout/grid.ts:1228 (layoutGrid)                 |     – |     0 | medium   |
| D19  | Compact drop acceptance undercounts spans that move up from their saved rows, so it accepts drops that do not fit                             | src/layout/grid.ts:330 (fitsCapacity)                |     – |     0 | medium   |
| D20  | Track justification widens a collapsed spanning child's rail beyond its rail size                                                             | src/layout/grid.ts:782 (gridGeometry)                |     – |     0 | medium   |
| D21  | Compact grids can leave available capacity empty after a collision                                                                            | src/layout/grid-cells.ts:124 (compactCells)          |     3 |     1 | medium   |
| D22  | Same-grid cell preview changes the compacting tie-break order                                                                                 | src/layout/grid-drop.ts:16 (projectGridDrop)         |     – |     0 | medium   |
| D23  | In a compact grid, an unpinned explicit cell can take the last slot before a pinned item gets it                                              | src/layout/grid-cells.ts:84 (reserveCells)           |     1 |     1 | medium   |
| D24  | A flow pin whose span cannot fit leaves a capacity slot empty                                                                                 | src/layout/grid-cells.ts:95 (reserveCells)           |     – |     0 | medium   |
| D25  | Explicit cells can leave a pinned span with no room even though the pin fits when placed alone                                                | src/layout/grid-cells.ts:102 (reserveCells)          |    31 |     1 | medium   |
| D26  | A direct cell preview can drop the arriving child's span                                                                                      | src/layout/grid-drop.ts:19 (projectGridDrop)         |     – |     0 | low      |
| D27  | Grid packing drops legacy span values from layout items that callers build themselves                                                         | src/layout/grid-cells.ts:39 (clampSpan)              |     – |     0 | low      |
| D28  | Wide and tall auto-balance choose grid dimensions from children that maxItems already excludes                                                | src/layout/grid/dims.ts:160 (resolveDims)            |     1 |     3 | medium   |
| D29  | Setting tracks.cols silently disables an explicit row cap                                                                                     | src/layout/grid/dims.ts:136 (resolveDims)            |     1 |     2 | medium   |
| D30  | An ordinary drop preview can restore the explicit cell it is supposed to clear                                                                | src/layout/grid/drop.ts:24 (projectGridDrop)         |     1 |     4 | medium   |
| D31  | Unplaced mode keeps a first row that does not fit the available height                                                                        | src/layout/grid/geometry.ts:108 (gridGeometry)       |     1 |     2 | medium   |
| D32  | A fixed-width column with nothing in it still causes horizontal overflow                                                                      | src/layout/grid/geometry.ts:197 (gridGeometry)       |     1 |     3 | medium   |
| D33  | Traces report explicit cells rejected for pixel size as collisions or as running out of count                                                 | src/layout/grid/layout.ts:38 (traceCells)            |     1 |     2 | low      |
| D34  | Pixel overflow changes the order of the unplaced list                                                                                         | src/layout/grid/geometry.ts:73 (gridGeometry)        |     2 |     2 | low      |
| D35  | A column cap can defeat fit's tie break that prefers the narrower grid                                                                        | src/layout/grid/dims.ts:155 (resolveDims)            |     2 |     1 | low      |
| D36  | Cell hit-testing misses the exposed edge of an overlapping track                                                                              | src/layout/grid/axis.ts:213 (trackAt)                |     2 |     2 | low      |
| D37  | Overlap can hide horizontal overflow from the reported extent                                                                                 | src/layout/grid/geometry.ts:197 (gridGeometry)       |     2 |     1 | low      |
| D38  | A child that cannot collapse loses both of its size floors                                                                                    | src/layout/grid/geometry.ts:63 (gridGeometry)        |     2 |     2 | medium   |
| D39  | A grid drop preview leaves out the incoming child on an ordinary insert                                                                       | src/layout/grid/drop.ts:23 (projectGridDrop)         |     3 |     1 | medium   |
| D40  | Rounding makes an exact-fit grid hold back its last row as if it overflowed                                                                   | src/layout/grid/geometry.ts:106 (gridGeometry)       |     3 |     2 | medium   |
| D41  | The capacity check rejects a free slot when an existing child has already lost a cell collision                                               | src/layout/grid/dims.ts:181 (fitsCapacity)           |     3 |     2 | medium   |
| D42  | A cell drop is accepted for a tracked row span that the grid then hides straight away                                                         | src/layout/grid/geometry.ts:146 (gridGeometry)       |     5 |     1 | medium   |
| D43  | Grid validation reports a row cap as ignored when that cap is actually in effect                                                              | src/layout/grid/dims.ts:137 (resolveDims)            |     5 |     1 | low      |
| D44  | In a compact grid at the item cap, a flowing pin is discarded so an unpinned explicit cell can take the last slot                             | src/layout/grid/cells.ts:98 (reserveCells)           |     6 |     5 | medium   |
| D45  | The capacity check rejects a free cell when existing spans already overlap, because the overlapping area is counted twice                     | src/layout/grid/dims.ts:78 (requestedArea)           |     6 |     3 | medium   |
| D46  | The GridConfig docs promise a conflict error for a cap that is intentionally ignored                                                          | src/layout/grid/config.ts:5 (GridConfig)             |     6 |     3 | low      |
| D47  | With overlapping rows, overflow and alignment use the final row's edge instead of the furthest edge                                           | src/layout/grid/geometry.ts:123 (gridGeometry)       |     6 |     5 | medium   |
| D48  | Space-between justification leaves unused space after overlapping columns                                                                     | src/layout/grid/geometry.ts:213 (gridGeometry)       |     6 |     1 | low      |
| D49  | Fitting fixed-width columns can give an infinite column count when the overlap is complete                                                    | src/layout/grid/dims.ts:35 (fitCols)                 |     6 |     4 | medium   |
| D50  | An invalid grid config is silently accepted until the first child appears                                                                     | src/layout/grid/layout.ts:46 (layoutGrid)            |     6 |     2 | low      |
| D51  | A fixed row count sizes the columns from children that maxItems already excludes                                                              | src/layout/grid/dims.ts:181 (resolveDims)            |     6 |     1 | medium   |
| D52  | A direct reorder preview leaves the source child at its old index                                                                             | src/layout/grid/drop.ts:26 (projectGridDrop)         |     6 |     4 | medium   |
| D53  | A collapsed span loses its requested extent when that extent equals the sum of the gaps it crosses                                            | src/layout/grid/axis.ts:131 (heldTracks)             |     7 |     1 | low      |
| D54  | maxItems bypasses the grid's smaller bounded cell capacity, so the capacity check accepts drops that do not fit                               | src/layout/grid/dims.ts:188 (fitsCapacity)           |     7 |     2 | medium   |
| D55  | Compact displacement can place the displaced child below the occupied cell the pointer selected                                               | src/layout/grid/cells.ts:180 (compactCells)          |     7 |     1 | medium   |
| D56  | An explicit span that was already rejected still counts toward requested area and blocks a drop into a free cell                              | src/layout/grid/dims.ts:96 (requestedArea)           |     7 |     2 | medium   |
| D57  | A span's extent can come out narrower than an overlapping column it covers                                                                    | src/layout/grid/axis.ts:100 (listedAxis)             |     7 |     4 | medium   |
| D58  | Fit orientation chooses the wrong column count when ordinary tiles span more than one cell                                                    | src/layout/grid/dims.ts:165 (resolveDims)            |     8 |     1 | medium   |
| D59  | Negative gaps can place panes past the leading edge of the viewport, and no overflow is reported                                              | src/layout/grid/layout.ts:133 (layoutGrid)           |     8 |     1 | medium   |
| D60  | A span resize handle is advertised even when dispatch refuses every step it could take                                                        | src/layout/grid/layout.ts:86 (layoutGrid)            |     8 |     1 | low      |
| D61  | A zero-height final row still takes a gap's worth of space from the open rows                                                                 | src/layout/grid/axis.ts:89 (listedAxis)              |     8 |     1 | medium   |
| D62  | Without compacting, an explicit pin gets priority over an earlier flowed pin                                                                  | src/layout/grid/cells.ts:117 (reserveCells)          |     9 |     1 | medium   |
| D63  | In a row-bounded grid, a span clipped at the bottom forces columns that are not needed                                                        | src/layout/grid/dims.ts:181 (resolveDims)            |     9 |     1 | medium   |
| D64  | A single collapse candidate can make a sparse grid trim its rows one at a time, which takes quadratic time                                    | src/layout/grid/geometry.ts:130 (gridGeometry)       |    10 |     1 | medium   |
| D65  | Hover acceptance enumerates every cell in explicit spans, so the capacity check's cost grows with span area on a hot path                     | src/layout/grid/dims.ts:104 (requestedArea)          |    11 |     5 | medium   |
| D66  | Fit orientation picks smaller cells when spans fragment a row                                                                                 | src/layout/grid/dims.ts:147 (fittedCols)             |    11 |     5 | medium   |
| D67  | An overlapping span can turn a zero-extent collapse into a visible pane                                                                       | src/layout/grid/axis.ts:166 (heldTracks)             |    11 |     4 | medium   |
| D68  | Unplaced mode keeps rows that extend above the viewport                                                                                       | src/layout/grid/geometry.ts:149 (gridGeometry)       |    11 |     2 | medium   |
| D69  | Overlapping pixel rows make sparse-grid culling scan quadratic in row count                                                                   | src/layout/grid/geometry.ts:164 (gridGeometry)       |    11 |     5 | medium   |
| D70  | Exact-fit fractional rows can be visible but refuse cell drops                                                                                | src/layout/grid/geometry.ts:214 (gridGeometry)       |    11 |     1 | low      |
| D71  | Compact grids give a later pin the last item slot based on its row                                                                            | src/layout/grid/cells.ts:192 (compactCells)          |    12 |     1 | medium   |
| D72  | Center alignment ignores the leading edge of overlapping tracks                                                                               | src/layout/grid/geometry.ts:57 (alignment)           |    12 |     2 | low      |
| D73  | A compact grid refuses a drop beside a pane it already had to unplace                                                                         | src/layout/grid/dims.ts:226 (fitsCapacity)           |    13 |     2 | medium   |
| D74  | Even spacing leaves unequal outer margins when pixel tracks overlap                                                                           | src/layout/grid/geometry.ts:60 (alignment)           |    14 |     1 | low      |
| D75  | Compact packing leaves a capacity slot empty after a pinned span fails to fit                                                                 | src/layout/grid/cells.ts:115 (reserveCells)          |    15 |     1 | medium   |
| D76  | A fill grid reports scroll overflow when every cell was rejected                                                                              | src/layout/grid/geometry.ts:275 (gridGeometry)       |    15 |     1 | low      |
| D77  | A span resize can shrink the span when the pointer moves right from the visible handle                                                        | src/layout/grid/layout.ts:101 (layoutGrid)           |    15 |     1 | low      |
| D78  | Non-compact admission scans pairs of explicit spans on every pointer move, so the capacity check is quadratic in explicit spans on a hot path | src/layout/grid/dims.ts:114 (requestedArea)          |    16 |     4 | medium   |
| D79  | Compact admission sorts residents and walks the full width of their spans on every pointer move                                               | src/layout/grid/cells.ts:250 (fitsCompactArrival)    |    16 |     4 | medium   |
| D80  | Compact admission charges space for an earlier flowing pane that cannot fit, so it refuses drops that would fit                               | src/layout/grid/cells.ts:265 (fitsCompactArrival)    |    16 |     3 | medium   |
| D81  | Fractional fixed column widths can lose the last exactly fitting column                                                                       | src/layout/grid/dims.ts:44 (fitCols)                 |    16 |     1 | medium   |
| D82  | Exact-fit center and end alignment leave overlapping tracks outside the viewport                                                              | src/layout/grid/geometry.ts:64 (alignment)           |    16 |     2 | medium   |
| D83  | Height culling drops overlapping rows that would fit after alignment                                                                          | src/layout/grid/geometry.ts:189 (gridGeometry)       |    16 |     3 | medium   |
| D84  | Fixed-width grid admission treats a physically bounded grid as unbounded                                                                      | src/layout/grid/dims.ts:263 (fitsCapacity)           |    16 |     2 | medium   |
| D85  | Fit orientation excludes column widths needed by spanning panels                                                                              | src/layout/grid/dims.ts:172 (fittedCols)             |    17 |     2 | medium   |
| D86  | Colliding explicit cells widen a grid whose columns are uncapped                                                                              | src/layout/grid/dims.ts:98 (requestedArea)           |    18 |     1 | medium   |
| D87  | Justifying around a shut column applies the same leftover width twice                                                                         | src/layout/grid/geometry.ts:60 (alignment)           |    18 |     1 | low      |
| D88  | The column-flow option's docs tell users to set a row cap the grid ignores                                                                    | src/layout/grid/config.ts:49 (GridConfig.flow)       |    18 |     1 | low      |
| D89  | A zero-width rail can leave share columns short of the available width                                                                        | src/layout/grid/axis.ts:267 (heldAxis)               |    19 |     1 | low      |
| D90  | Compact admission can reject a cell drop that fits the visible fixed-width grid                                                               | src/layout/grid/admission.ts:61 (fitsCapacity)       |    19 |     1 | low      |
| D91  | Orientation fit sizes the grid for a colliding child instead of its replacement                                                               | src/layout/grid/dims.ts:246 (resolveDims)            |    20 |     1 | medium   |
| D92  | A bounded grid accepts an incoming span that cannot occupy any free block                                                                     | src/layout/grid/admission.ts:41 (fitsCompactArrival) |    20 |     4 | medium   |
| D93  | A collapsed column erases the gap to an open column beyond it                                                                                 | src/layout/grid/axis.ts:106 (listedAxis)             |    20 |     3 | medium   |
| D94  | The item cap prevents reordering a grid that already exceeds it                                                                               | src/layout/grid/admission.ts:56 (fitsCapacity)       |    20 |     1 | medium   |
| D95  | A failed compact pin reservation lets an unpinned pane take a feasible pin's slot                                                             | src/layout/grid/cells.ts:121 (reserveCells)          |    21 |     3 | medium   |
| D96  | One collapsed row can make ordinary pixel culling quadratic                                                                                   | src/layout/grid/geometry.ts:233 (fitRows)            |    21 |     2 | medium   |
| D97  | Fit orientation scores rows that a non-filling grid will never draw                                                                           | src/layout/grid/dims.ts:197 (fittedCols)             |    21 |     5 | medium   |
| D98  | Fixed-cell configuration docs describe the minimum-size exemption as applying to both axes                                                    | src/layout/grid/config.ts:86 (GridConfig.cell)       |    21 |     1 | low      |
| D99  | An infeasible flowing pin can exhaust the non-compact pin selection                                                                           | src/layout/grid/cells.ts:155 (reserveCells)          |    21 |     2 | medium   |
| D100 | Noncompact admission charges a resident span the grid already leaves unplaced                                                                 | src/layout/grid/admission.ts:66 (fitsCapacity)       |    22 |     4 | medium   |
| D101 | Even alignment can cull an overlapping row whose full interval fits exactly                                                                   | src/layout/grid/geometry.ts:72 (alignment)           |    22 |     2 | low      |
| D102 | Fit orientation breaks its narrower-grid tie rule when empty rows are retained                                                                | src/layout/grid/dims.ts:193 (fittedCols)             |    23 |     1 | low      |
| D103 | Direct grid reorder preview ignores the requested insertion index                                                                             | src/layout/grid/drop.ts:28 (projectGridDrop)         |    24 |     1 | low      |
| D104 | Compact layout traces a capacity collision as an out-of-bounds stored row                                                                     | src/layout/grid/layout.ts:31 (traceCells)            |    24 |     1 | low      |
| D105 | Compact admission without a source counts panes gravity has already pushed out                                                                | src/layout/grid/admission.ts:66 (fitsCapacity)       |    25 |     1 | low      |
| D106 | Between alignment can cull overlapping rows that fit in the viewport                                                                          | src/layout/grid/geometry.ts:102 (alignment)          |    26 |     1 | medium   |
| D107 | An ordinary unit drop can evict a resident span even when the area check passes                                                               | src/layout/grid/admission.ts:144 (fitsCapacity)      |    28 |     5 | medium   |
| D108 | Compact admission accepts a drop that pushes a resident out of the last row                                                                   | src/layout/grid/admission.ts:36 (fitsCompactArrival) |    28 |     3 | medium   |
| D109 | Compact admission ignores an explicit column bound when rows are uncapped                                                                     | src/layout/grid/admission.ts:127 (fitsCapacity)      |    28 |     3 | medium   |
| D110 | An unplaced explicit span can veto a valid cell drop                                                                                          | src/layout/grid/admission.ts:80 (fitsReservation)    |    28 |     5 | medium   |
| D111 | Fit orientation sizes a compact grid from flowing panes that the item cap excludes                                                            | src/layout/grid/dims.ts:270 (resolveDims)            |    28 |     3 | medium   |
| D112 | A rejected overlapping span can set the minimum width of a fitted grid                                                                        | src/layout/grid/dims.ts:202 (fittedCols)             |    28 |     4 | medium   |
| D113 | Compact flow admission can make room for an arriving unit by dropping a resident span                                                         | src/layout/grid/admission.ts:49 (fitsCompactArrival) |    28 |     2 | medium   |
| D114 | Reorder admission can approve moving the dragged pane into overflow                                                                           | src/layout/grid/admission.ts:137 (fitsCapacity)      |    28 |     2 | medium   |
| D115 | Compact admission can count free cells already covered by a feasible span                                                                     | src/layout/grid/admission.ts:51 (fitsCompactArrival) |    29 |     1 | medium   |
| D116 | Fit orientation scores a fixed-height grid using imaginary row heights                                                                        | src/layout/grid/dims.ts:236 (fittedCols)             |    30 |     1 | medium   |
| D117 | Compact rows that never place can make the grid wider than needed                                                                             | src/layout/grid/dims.ts:326 (resolveDims)            |    32 |     1 | medium   |
