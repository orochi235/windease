# layout.grid_2: saturation

Repeated blind reviews of the area `layout.grid_2` (8 files, 1200 lines) at the frozen commit
`4764ad5034`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D106 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report layout.grid_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |   9 |       12 |  12 |   0 |          – |      – |        – | $0.49 |    $0.04 |     3.5 |
|   2 | codex  |       11 |   5 |       18 |  14 |   4 |       30.3 |   12.3 |    40.5% | $0.50 |    $0.06 |     3.4 |
|   3 | codex  |       11 |   4 |       22 |  16 |   2 |       64.7 |   42.7 |    44.4% | $0.45 |    $0.07 |     2.8 |
|   4 | codex  |       11 |   6 |       29 |  21 |   3 |       84.1 |   55.1 |    45.7% | $0.50 |    $0.07 |     3.1 |
|   5 | codex  |       10 |   0 |       29 |  17 |   6 |       48.3 |   19.3 |    29.5% | $0.53 |    $0.09 |     3.6 |
|   6 | codex  |        7 |   7 |       36 |  24 |   6 |       76.0 |   40.0 |    39.0% | $0.49 |    $0.08 |     3.3 |
|   7 | codex  |       10 |   5 |       41 |  24 |  11 |       63.4 |   22.4 |    31.5% | $0.51 |    $0.08 |     3.2 |
|   8 | codex  |       11 |   8 |       49 |  32 |   8 |      105.0 |   56.0 |    38.8% | $0.61 |    $0.08 |     4.1 |
|   9 | codex  |       11 |   4 |       53 |  34 |   8 |      117.2 |   64.2 |    36.5% | $0.48 |    $0.09 |     3.4 |
|  10 | codex  |        8 |   2 |       55 |  32 |  12 |       93.4 |   38.4 |    30.8% | $0.52 |    $0.09 |     3.0 |
|  11 | codex  |        8 |   8 |       62 |  39 |  12 |      119.6 |   57.6 |    35.7% | $0.57 |    $0.09 |     3.6 |
|  12 | codex  |        6 |   2 |       64 |  38 |  15 |      108.1 |   44.1 |    32.8% | $0.54 |    $0.10 |     2.7 |
|  13 | codex  |        8 |   6 |       70 |  43 |  16 |      123.3 |   53.3 |    35.2% | $0.52 |    $0.10 |     2.9 |
|  14 | codex  |        7 |   1 |       71 |  42 |  15 |      125.6 |   54.6 |    32.9% | $0.59 |    $0.10 |     3.7 |
|  15 | codex  |        7 |   4 |       75 |  44 |  16 |      131.5 |   56.5 |    32.7% | $0.58 |    $0.11 |     3.1 |
|  16 | codex  |        2 |   1 |       76 |  45 |  16 |      135.3 |   59.3 |    33.3% | $0.45 |    $0.11 |     2.7 |
|  17 | codex  |        3 |   3 |       79 |  48 |  16 |      146.8 |   67.8 |    34.9% | $0.45 |    $0.11 |     3.1 |
|  18 | codex  |        3 |   2 |       81 |  49 |  17 |      147.7 |   66.7 |    34.9% | $0.39 |    $0.11 |     1.7 |
|  19 | codex  |        3 |   1 |       82 |  48 |  18 |      142.6 |   60.6 |    33.2% | $0.37 |    $0.12 |     1.9 |
|  20 | codex  |        3 |   1 |       83 |  49 |  17 |      150.1 |   67.1 |    33.3% | $0.37 |    $0.12 |     2.5 |
|  21 | codex  |        4 |   0 |       83 |  47 |  19 |      138.4 |   55.4 |    30.9% | $0.38 |    $0.12 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        8 |        9.3 |    1.3 |    11.9% |       – |
| all sources | Chao2     |        27 |      108 |       21.0 |   54.1 |    24.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                | where                                                                      | first | codex | severity |
|------|---------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1   | Sticky spans overlap the next sticky track                                                                                            | src/layout/grid.ts:887 (stickCells)                                        |     – |     0 | medium   |
| D2   | A celled child can take the last slot from a pinned child                                                                             | src/layout/grid.ts:393 (resolveTiling)                                     |     1 |     1 | medium   |
| D3   | A later pinned child wins a contested explicit cell                                                                                   | src/layout/grid.ts:393 (resolveTiling)                                     |     – |     0 | medium   |
| D4   | Share-track resize writes the wrong widths when a track starts at its floor                                                           | src/layout/grid.ts:1026 (draggedTracks)                                    |     – |     0 | medium   |
| D5   | A pixel track seam can resize a child whose resize lock is set                                                                        | src/layout/grid.ts:951 (trackSeams)                                        |     – |     0 | medium   |
| D6   | Sticky cells scroll away from their span resize handles                                                                               | src/layout/grid.ts:904 (stickCells)                                        |     – |     0 | medium   |
| D7   | Incoming drop previews forget the dragged child's existing span                                                                       | src/layout/grid.ts:1178 (getDropPreview)                                   |     – |     0 | medium   |
| D8   | Cell drops can commit a span that overlaps an existing explicit cell                                                                  | src/layout/grid.ts:1202 (cellAt)                                           |     – |     0 | medium   |
| D9   | Same-parent reorder previews reject drops the engine accepts                                                                          | src/layout/grid.ts:1185 (getDropPreview)                                   |     4 |     1 | medium   |
| D10  | Share tracks report overflow even when every track's floor fits                                                                       | src/layout/grid.ts:527 (trackSizes)                                        |     – |     0 | medium   |
| D11  | An uncapped grid withholds a pane that would fit if more columns were added                                                           | src/layout/grid.ts:404 (resolveTiling)                                     |     – |     0 | medium   |
| D12  | Home and End move a grid span by only one cell instead of to the limit                                                                | src/layout/grid.ts:1252 (dispatchAffordance)                               |     – |     0 | medium   |
| D13  | Pixel seams under end justification drift away from the pointer during drag                                                           | src/layout/grid.ts:1004 (draggedTracks)                                    |     – |     0 | medium   |
| D14  | Config validation warns when both documented grid caps are set together                                                               | src/layout/grid.ts:1167 (gridStrategy configConflicts)                     |     2 |     1 | low      |
| D15  | Dragging a share seam can make the combined width of the two tracks it resizes grow                                                   | src/layout/grid.ts:830 (seamAt)                                            |     – |     0 | medium   |
| D16  | Under center justification, an overflowing track shrinks faster than the pointer moves while dragging its seam                        | src/layout/grid.ts:892 (seamAt)                                            |     – |     0 | medium   |
| D17  | A span handle can advertise a maximum below the span's current value                                                                  | src/layout/grid.ts:1183 (spanLimits)                                       |     – |     0 | medium   |
| D18  | A compacted child loses its resize range because span limits read its saved row, which never moved                                    | src/layout/grid.ts:1188 (spanLimits)                                       |     – |     0 | medium   |
| D19  | Pixel seam resize limits use configured widths for collapsed tracks instead of their rail size                                        | src/layout/grid.ts:900 (seamAt)                                            |     – |     0 | medium   |
| D20  | A cell excluded by the row cap still squeezes every valid column                                                                      | src/layout/grid.ts:389 (resolveTiling)                                     |     – |     0 | medium   |
| D21  | A cell drop can place the incoming child below the pixel row cutoff, so it disappears                                                 | src/layout/grid.ts:1375 (cellAt)                                           |     – |     0 | medium   |
| D22  | A pixel seam cannot move when all of the remaining share space lies before it                                                         | src/layout/grid.ts:884 (seamAt), src/layout/grid.ts:1116 (draggedTracks)   |     1 |     1 | medium   |
| D23  | Resizing one span axis can overwrite a change on the other axis that has not been published yet                                       | src/layout/grid.ts:1450 (dispatchAffordance)                               |     – |     0 | medium   |
| D24  | A same-grid cell drop preview can resolve a collision in the opposite order from the commit                                           | src/layout/grid.ts:1353 (getDropPreview), src/layout/grid.ts:1361 (layout) |     – |     0 | medium   |
| D25  | Shrinking a flowing span through its affordance can evict a sibling from the grid                                                     | src/layout/grid.ts:1443 (dispatchAffordance)                               |     – |     0 | medium   |
| D26  | A pixel seam drag can write a track width outside the maximum the seam reports                                                        | src/layout/grid.ts:1136 (draggedTracks)                                    |     – |     0 | low      |
| D27  | A single pinned child makes span limits run a full repack for every resize handle                                                     | src/layout/grid.ts:1194 (spanLimits)                                       |     – |     0 | medium   |
| D28  | A later celled sibling can block growth it loses to in the actual grid                                                                | src/layout/grid-reach.ts:112 (spanReacher)                                 |     – |     0 | medium   |
| D29  | A flowed item's resize ceiling can make the item disappear                                                                            | src/layout/grid-reach.ts:228 (spanReacher)                                 |     – |     0 | medium   |
| D30  | Uncapped flowed items can have a resize maximum below their current span                                                              | src/layout/grid-reach.ts:52 (spanReacher)                                  |     – |     0 | medium   |
| D31  | A span resize can replace a visible sibling with a previously withheld sibling                                                        | src/layout/grid-reach.ts:134 (probeReach)                                  |     – |     0 | medium   |
| D32  | The grid resize calculation can withhold a seam from the pinned item that wins the collision                                          | src/layout/grid-reach.ts:63 (spanReacher)                                  |     – |     0 | medium   |
| D33  | Shrinking a span by one cell can evict a sibling even though the resize handle says the span fits                                     | src/layout/grid-reach.ts:202 (spanReacher, reachOn)                        |     – |     0 | medium   |
| D34  | Grid resize reach ignores columns the grid could add, so the reported maximum span is too low                                         | src/layout/grid-reach.ts:238 (spanReacher)                                 |     1 |     1 | medium   |
| D35  | Grid span handles lose the pointer's initial grab offset                                                                              | src/layout/grid/resize.ts:128 (dispatchGrid)                               |     1 |     4 | medium   |
| D36  | Span bounds advertise a minimum the same handle refuses to reach                                                                      | src/layout/grid/resize.ts:140 (dispatchGrid)                               |     1 |     1 | medium   |
| D37  | Uncapped row handles stop at the pane count even when many visible rows are free                                                      | src/layout/grid/reach.ts:235 (spanReacher)                                 |     1 |     1 | medium   |
| D38  | An end-aligned seam resizes the wrong track while the grid overflows                                                                  | src/layout/grid/seams.ts:59 (seamAt)                                       |     1 |     3 | medium   |
| D39  | A collapsed rail removes the resize handle from the open track before it                                                              | src/layout/grid/seams.ts:147 (trackSeams)                                  |     1 |     1 | medium   |
| D40  | Compact cell hit-testing accepts a span the compact grid cannot place                                                                 | src/layout/grid/strategy.ts:86 (cellAt)                                    |     1 |     3 | medium   |
| D41  | A tracked row resize can grow through another row's minimum and unplace it                                                            | src/layout/grid/seams.ts:72 (seamAt)                                       |     1 |     3 | medium   |
| D42  | A span resize indirectly changes the height of a resize-locked sibling                                                                | src/layout/grid/resize.ts:155 (dispatchGrid)                               |     1 |     1 | medium   |
| D43  | Adding a column track list silently removes the configured row cap                                                                    | src/layout/grid/strategy.ts:48 (gridStrategy.configConflicts)              |     1 |     1 | medium   |
| D44  | Growing a span to an intermediate value can hide a sibling even though the advertised maximum span fits                               | src/layout/grid/resize.ts:142 (dispatchGrid)                               |     2 |     4 | high     |
| D45  | An end-justified share seam advertises it can move while its position stays fixed                                                     | src/layout/grid/seams.ts:104 (seamAt)                                      |     2 |     2 | medium   |
| D46  | A span handle is exposed even when it cannot safely resize in either direction                                                        | src/layout/grid/resize.ts:64 (spanLimits)                                  |     2 |     1 | low      |
| D47  | A tracked seam grabbed off-center jumps to the pointer instead of keeping the grab offset                                             | src/layout/grid/seams.ts:209 (draggedTracks)                               |     2 |     1 | low      |
| D48  | The chosen weight scale makes share seams drop repeated keyboard steps                                                                | src/layout/grid/seams.ts:249 (draggedTracks)                               |     2 |     2 | low      |
| D49  | A pixel seam between share tracks moves only part of the pointer distance during drag                                                 | src/layout/grid/seams.ts:212 (draggedTracks)                               |     3 |     2 | medium   |
| D50  | An end-aligned seam resizes an unused column and does not move                                                                        | src/layout/grid/seams.ts:58 (seamAt)                                       |     3 |     3 | medium   |
| D51  | The grid preview accepts a same-parent cell drop that the drag engine rejects                                                         | src/layout/grid/strategy.ts:67 (gridStrategy.getDropPreview)               |     3 |     2 | medium   |
| D52  | A distributed gap lets a track seam resize a resize-locked spanning pane                                                              | src/layout/grid/seams.ts:150 (trackSeams)                                  |     3 |     1 | medium   |
| D53  | Under center justification, a seam moves less than the pointer when the trailing share columns are empty                              | src/layout/grid/seams.ts:55 (seamAt)                                       |     4 |     1 | medium   |
| D54  | A cell drop in a compact grid can push an existing pane into the cell the pointer targeted                                            | src/layout/grid/strategy.ts:105 (gridStrategy.cellAt)                      |     4 |     1 | medium   |
| D55  | A one-row grid that has room to add columns can expose no horizontal span resize handle                                               | src/layout/grid/resize.ts:39 (spanLimits)                                  |     4 |     2 | medium   |
| D56  | Dragging a pixel row seam can evict a share row even though that row's minimum still fits                                             | src/layout/grid/seams.ts:77 (seamAt)                                       |     4 |     1 | medium   |
| D57  | An end-aligned separator announces a different track from the one it actually resizes                                                 | src/layout/grid/seams.ts:167 (trackSeams)                                  |     4 |     1 | medium   |
| D58  | Grid canAccept counts compact cells that are already occupied as free capacity                                                        | src/layout/grid/strategy.ts:54 (gridStrategy.canAccept)                    |     4 |     2 | medium   |
| D59  | Under between justification, dragging a share seam at the occupied edge moves it opposite to the pointer                              | src/layout/grid/seams.ts:278 (draggedTracks)                               |     6 |     1 | medium   |
| D60  | A share seam can resize a resize-locked pane through a distributed gap                                                                | src/layout/grid/seams.ts:181 (trackSeams)                                  |     6 |     4 | medium   |
| D61  | Arrow-key span resizing stops at an infeasible intermediate span and cannot reach feasible values further inside the advertised range | src/layout/grid/resize.ts:164 (dispatchGrid)                               |     6 |     3 | medium   |
| D62  | Cell targeting accepts a drop for a pane whose own height floor pushes it past the cutoff, so the pane disappears                     | src/layout/grid/strategy.ts:169 (cellAt)                                   |     6 |     5 | medium   |
| D63  | The fast preview path and the normal preview path give different results for the same in-grid cell move                               | src/layout/grid/strategy.ts:86 (getDropPreview)                            |     6 |     5 | medium   |
| D64  | Holding a span drag still keeps growing an auto-sized row span                                                                        | src/layout/grid/resize.ts:148 (dispatchGrid)                               |     6 |     3 | medium   |
| D65  | An uncapped auto grid offers less horizontal span reach than the same grid with a cap set, because it ignores columns it could add    | src/layout/grid/resize.ts:27 (spanLimits)                                  |     6 |     2 | medium   |
| D66  | A share seam moves less than the pointer during drag when one of its columns is unused                                                | src/layout/grid/seams.ts:257 (draggedTracks)                               |     7 |     2 | medium   |
| D67  | Fixed-height overflow can make a content-sized host see two different grid row counts                                                 | src/layout/grid/tiling.ts:171 (gridTiling)                                 |     7 |     1 | low      |
| D68  | A resize-locked share track sitting at its floor blocks a pixel seam even though the seam cannot resize it                            | src/layout/grid/seams.ts:178 (trackSeams)                                  |     7 |     1 | medium   |
| D69  | A compact cell drop that targets a panel's lower rows does not displace that panel                                                    | src/layout/grid/strategy.ts:141 (gridStrategy.cellAt)                      |     7 |     2 | medium   |
| D70  | Headless grid focus can select a collapsed container                                                                                  | src/layout/grid/strategy.ts:64 (gridStrategy.shownChildren)                |     7 |     1 | medium   |
| D71  | Under center justification, a share-track seam moves only half as far as the pointer during drag                                      | src/layout/grid/seams.ts:277 (draggedTracks)                               |     8 |     2 | medium   |
| D72  | The drop preview accepts an incoming child that the grid could not actually pack                                                      | src/layout/grid/strategy.ts:86 (getDropPreview)                            |     8 |     1 | medium   |
| D73  | Span resizing checks one span value but writes a different one, which can evict a sibling                                             | src/layout/grid/resize.ts:169 (dispatchGrid)                               |     8 |     1 | medium   |
| D74  | During its own drag, an end-aligned pixel seam switches which tracks it resizes                                                       | src/layout/grid/seams.ts:66 (seamAt)                                       |     8 |     1 | medium   |
| D75  | Following the content-sizing recipe gives an empty grid a negative height                                                             | src/layout/grid/tiling.ts:170 (gridTiling)                                 |     8 |     1 | low      |
| D76  | The tiling API docs do not mention the viewport that fit orientation needs                                                            | src/layout/grid/tiling.ts:152 (gridTiling)                                 |     8 |     2 | low      |
| D77  | A pixel-culling cutoff blocks a row-span increase that would be safe                                                                  | src/layout/grid/resize.ts:79 (spanLimits)                                  |     8 |     2 | medium   |
| D78  | An empty grid skips the config validation that the tiling API promises                                                                | src/layout/grid/tiling.ts:170 (gridTiling)                                 |     8 |     1 | low      |
| D79  | Under compaction, panes in a column-flow grid cannot grow their span into an empty column                                             | src/layout/grid/resize.ts:84 (spanLimits)                                  |     9 |     1 | medium   |
| D80  | Share seams stay focusable even when both of their tracks are already at their floor and cannot move                                  | src/layout/grid/seams.ts:115 (seamAt)                                      |     9 |     1 | low      |
| D81  | A cell drop can target space that a sticky heading covers                                                                             | src/layout/grid/strategy.ts:107 (cellAt)                                   |     9 |     1 | medium   |
| D82  | A compact grid can give the last capacity slot to an unpinned pane instead of a pinned one                                            | src/layout/grid/tiling.ts:73 (resolveTiling)                               |     9 |     1 | medium   |
| D83  | A centered span handle changes span at different pointer positions depending on drag direction                                        | src/layout/grid/resize.ts:148 (dispatchGrid)                               |    10 |     1 | medium   |
| D84  | Empty trailing pixel columns prevent an occupied column's seam from growing it                                                        | src/layout/grid/seams.ts:83 (seamAt)                                       |    10 |     1 | medium   |
| D85  | Bounded grid admission scans span pairs on every pointermove                                                                          | src/layout/grid/strategy.ts:83 (gridStrategy.canAccept)                    |    11 |     6 | medium   |
| D86  | The last row's span handle accepts keyboard growth but cannot grow by dragging                                                        | src/layout/grid/resize.ts:174 (dispatchGrid)                               |    11 |     3 | medium   |
| D87  | Fitted-grid span bounds omit columns the resize itself would create                                                                   | src/layout/grid/resize.ts:81 (spanLimits.max)                              |    11 |     3 | medium   |
| D88  | Strict cell drops reject spans that can fit after the destination grows                                                               | src/layout/grid/strategy.ts:153 (gridStrategy.cellAt)                      |    11 |     1 | medium   |
| D89  | Resizing a tracked row can change the size of a resize-locked pane                                                                    | src/layout/grid/seams.ts:191 (trackSeams)                                  |    11 |     1 | medium   |
| D90  | An unused share column disables resize between end-aligned pixel columns                                                              | src/layout/grid/seams.ts:63 (seamAt)                                       |    11 |     1 | medium   |
| D91  | Shrinking an overlapping row track can cull the row below it                                                                          | src/layout/grid/seams.ts:70 (seamAt)                                       |    11 |     3 | medium   |
| D92  | Grid config diagnostics flag a capacity conflict that layout accepts                                                                  | src/layout/grid/strategy.ts:76 (gridStrategy.configConflicts)              |    11 |     3 | low      |
| D93  | Fit-oriented grid advertises a span that the resize command cannot reach                                                              | src/layout/grid/resize.ts:41 (spanLimits)                                  |    12 |     1 | medium   |
| D94  | A fragmented grid can add an unnecessary column and shrink every pane                                                                 | src/layout/grid/tiling.ts:84 (resolveTiling)                               |    12 |     1 | medium   |
| D95  | Resizing a tracked row can make the seam jump when a hidden row starts to fit                                                         | src/layout/grid/seams.ts:97 (seamAt)                                       |    13 |     2 | medium   |
| D96  | Compact grid admission sorts and walks span widths on every pointermove                                                               | src/layout/grid/strategy.ts:83 (gridStrategy.canAccept)                    |    13 |     2 | medium   |
| D97  | Tilted column seams scroll away from frozen heading rows                                                                              | src/layout/grid/sticky.ts:86 (stickCells)                                  |    13 |     2 | medium   |
| D98  | Compact cell-drop displacement cannot target a flowed panel below the first row                                                       | src/layout/grid/strategy.ts:193 (gridStrategy.cellAt)                      |    13 |     1 | medium   |
| D99  | Track seams start below the leading edge of overlapping tracks                                                                        | src/layout/grid/seams.ts:178 (trackSeams)                                  |    13 |     2 | medium   |
| D100 | The End key stops short of a fractional pixel track maximum                                                                           | src/layout/grid/seams.ts:276 (draggedTracks)                               |    13 |     1 | low      |
| D101 | Incoming previews can replace an existing pane when the optional reorder flag is omitted                                              | src/layout/grid/strategy.ts:32 (previewLayout)                             |    14 |     1 | low      |
| D102 | A span handle cannot shrink a pane whose trailing edge stays at the viewport edge                                                     | src/layout/grid/resize.ts:165 (dispatchGrid)                               |    15 |     1 | medium   |
| D103 | Arrow keys move a distributed share seam opposite the pointer                                                                         | src/layout/grid/seams.ts:271 (draggedTracks)                               |    15 |     1 | medium   |
| D104 | A cell drop is rejected before it can move a culled pane out of its footprint                                                         | src/layout/grid/strategy.ts:137 (cellAt)                                   |    15 |     1 | medium   |
| D105 | A track seam can grow a row out of view beside a gap-only collapsed pane                                                              | src/layout/grid/seams.ts:89 (seamAt)                                       |    15 |     1 | medium   |
| D106 | Warped horizontal seams borrow sticky offsets from unrelated rows                                                                     | src/layout/grid/sticky.ts:90 (stickCells)                                  |    16 |     5 | medium   |
| D107 | Split row seams lose the frozen-column inset                                                                                          | src/layout/grid/sticky.ts:91 (stickCells)                                  |    17 |     2 | medium   |
| D108 | End-aligned overflowing tracks advertise a size range but dispatch a position range                                                   | src/layout/grid/seams.ts:226 (trackSeams)                                  |    17 |     4 | medium   |
| D109 | A share seam can resize a locked spanning pane between equal-width endpoints                                                          | src/layout/grid/seams.ts:215 (trackSeams)                                  |    17 |     1 | low      |
| D110 | Dragging a row seam can widen a resize-locked pane when a culled row returns                                                          | src/layout/grid/seams.ts:216 (trackSeams)                                  |    18 |     2 | medium   |
| D111 | A span drag cannot return to its starting size after shrinking a tall pane                                                            | src/layout/grid/resize.ts:90 (spanLimits)                                  |    18 |     1 | medium   |
| D112 | Grid visibility reports children as shown before it knows how many fixed-width columns fit                                            | src/layout/grid/strategy.ts:88 (gridStrategy.shownChildren)                |    19 |     1 | medium   |
| D113 | Growing a pixel track with an overlapping gap can exceed the viewport                                                                 | src/layout/grid/seams.ts:96 (seamAt)                                       |    20 |     2 | medium   |
| D114 | Capacity rejects a drop that fits after an edge span is clipped                                                                       | src/layout/grid.ts:327 (fitsCapacity)                                      |     – |     0 | medium   |
| D115 | Compact drop acceptance undercounts spans that move up from their saved rows, so it accepts drops that do not fit                     | src/layout/grid.ts:330 (fitsCapacity)                                      |     – |     0 | medium   |
