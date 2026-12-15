# layout.grid_2: saturation

Repeated blind reviews of the area `layout.grid_2` (8 files, 1200 lines) at the frozen commit
`4764ad5034`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report layout.grid_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        11 |       52 |        5.0 |   21.9 |    20.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                         | where                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Sticky spans overlap the next sticky track                                                                     | src/layout/grid.ts:887 (stickCells)                                        |     – |     0 | medium   |
| D2  | A celled child can take the last slot from a pinned child                                                      | src/layout/grid.ts:393 (resolveTiling)                                     |     1 |     1 | medium   |
| D3  | A later pinned child wins a contested explicit cell                                                            | src/layout/grid.ts:393 (resolveTiling)                                     |     – |     0 | medium   |
| D4  | Share-track resize writes the wrong widths when a track starts at its floor                                    | src/layout/grid.ts:1026 (draggedTracks)                                    |     – |     0 | medium   |
| D5  | A pixel track seam can resize a child whose resize lock is set                                                 | src/layout/grid.ts:951 (trackSeams)                                        |     – |     0 | medium   |
| D6  | Sticky cells scroll away from their span resize handles                                                        | src/layout/grid.ts:904 (stickCells)                                        |     – |     0 | medium   |
| D7  | Incoming drop previews forget the dragged child's existing span                                                | src/layout/grid.ts:1178 (getDropPreview)                                   |     – |     0 | medium   |
| D8  | Cell drops can commit a span that overlaps an existing explicit cell                                           | src/layout/grid.ts:1202 (cellAt)                                           |     – |     0 | medium   |
| D9  | Same-parent reorder previews reject drops the engine accepts                                                   | src/layout/grid.ts:1185 (getDropPreview)                                   |     4 |     1 | medium   |
| D10 | Share tracks report overflow even when every track's floor fits                                                | src/layout/grid.ts:527 (trackSizes)                                        |     – |     0 | medium   |
| D11 | An uncapped grid withholds a pane that would fit if more columns were added                                    | src/layout/grid.ts:404 (resolveTiling)                                     |     – |     0 | medium   |
| D12 | Home and End move a grid span by only one cell instead of to the limit                                         | src/layout/grid.ts:1252 (dispatchAffordance)                               |     – |     0 | medium   |
| D13 | Pixel seams under end justification drift away from the pointer during drag                                    | src/layout/grid.ts:1004 (draggedTracks)                                    |     – |     0 | medium   |
| D14 | Config validation warns when both documented grid caps are set together                                        | src/layout/grid.ts:1167 (gridStrategy configConflicts)                     |     2 |     1 | low      |
| D15 | Dragging a share seam can make the combined width of the two tracks it resizes grow                            | src/layout/grid.ts:830 (seamAt)                                            |     – |     0 | medium   |
| D16 | Under center justification, an overflowing track shrinks faster than the pointer moves while dragging its seam | src/layout/grid.ts:892 (seamAt)                                            |     – |     0 | medium   |
| D17 | A span handle can advertise a maximum below the span's current value                                           | src/layout/grid.ts:1183 (spanLimits)                                       |     – |     0 | medium   |
| D18 | A compacted child loses its resize range because span limits read its saved row, which never moved             | src/layout/grid.ts:1188 (spanLimits)                                       |     – |     0 | medium   |
| D19 | Pixel seam resize limits use configured widths for collapsed tracks instead of their rail size                 | src/layout/grid.ts:900 (seamAt)                                            |     – |     0 | medium   |
| D20 | A cell excluded by the row cap still squeezes every valid column                                               | src/layout/grid.ts:389 (resolveTiling)                                     |     – |     0 | medium   |
| D21 | A cell drop can place the incoming child below the pixel row cutoff, so it disappears                          | src/layout/grid.ts:1375 (cellAt)                                           |     – |     0 | medium   |
| D22 | A pixel seam cannot move when all of the remaining share space lies before it                                  | src/layout/grid.ts:884 (seamAt), src/layout/grid.ts:1116 (draggedTracks)   |     1 |     1 | medium   |
| D23 | Resizing one span axis can overwrite a change on the other axis that has not been published yet                | src/layout/grid.ts:1450 (dispatchAffordance)                               |     – |     0 | medium   |
| D24 | A same-grid cell drop preview can resolve a collision in the opposite order from the commit                    | src/layout/grid.ts:1353 (getDropPreview), src/layout/grid.ts:1361 (layout) |     – |     0 | medium   |
| D25 | Shrinking a flowing span through its affordance can evict a sibling from the grid                              | src/layout/grid.ts:1443 (dispatchAffordance)                               |     – |     0 | medium   |
| D26 | A pixel seam drag can write a track width outside the maximum the seam reports                                 | src/layout/grid.ts:1136 (draggedTracks)                                    |     – |     0 | low      |
| D27 | A single pinned child makes span limits run a full repack for every resize handle                              | src/layout/grid.ts:1194 (spanLimits)                                       |     – |     0 | medium   |
| D28 | A later celled sibling can block growth it loses to in the actual grid                                         | src/layout/grid-reach.ts:112 (spanReacher)                                 |     – |     0 | medium   |
| D29 | A flowed item's resize ceiling can make the item disappear                                                     | src/layout/grid-reach.ts:228 (spanReacher)                                 |     – |     0 | medium   |
| D30 | Uncapped flowed items can have a resize maximum below their current span                                       | src/layout/grid-reach.ts:52 (spanReacher)                                  |     – |     0 | medium   |
| D31 | A span resize can replace a visible sibling with a previously withheld sibling                                 | src/layout/grid-reach.ts:134 (probeReach)                                  |     – |     0 | medium   |
| D32 | The grid resize calculation can withhold a seam from the pinned item that wins the collision                   | src/layout/grid-reach.ts:63 (spanReacher)                                  |     – |     0 | medium   |
| D33 | Shrinking a span by one cell can evict a sibling even though the resize handle says the span fits              | src/layout/grid-reach.ts:202 (spanReacher, reachOn)                        |     – |     0 | medium   |
| D34 | Grid resize reach ignores columns the grid could add, so the reported maximum span is too low                  | src/layout/grid-reach.ts:238 (spanReacher)                                 |     1 |     1 | medium   |
| D35 | Grid span handles lose the pointer's initial grab offset                                                       | src/layout/grid/resize.ts:128 (dispatchGrid)                               |     1 |     4 | medium   |
| D36 | Span bounds advertise a minimum the same handle refuses to reach                                               | src/layout/grid/resize.ts:140 (dispatchGrid)                               |     1 |     1 | medium   |
| D37 | Uncapped row handles stop at the pane count even when many visible rows are free                               | src/layout/grid/reach.ts:235 (spanReacher)                                 |     1 |     1 | medium   |
| D38 | An end-aligned seam resizes the wrong track while the grid overflows                                           | src/layout/grid/seams.ts:59 (seamAt)                                       |     1 |     3 | medium   |
| D39 | A collapsed rail removes the resize handle from the open track before it                                       | src/layout/grid/seams.ts:147 (trackSeams)                                  |     1 |     1 | medium   |
| D40 | Compact cell hit-testing accepts a span the compact grid cannot place                                          | src/layout/grid/strategy.ts:86 (cellAt)                                    |     1 |     3 | medium   |
| D41 | A tracked row resize can grow through another row's minimum and unplace it                                     | src/layout/grid/seams.ts:72 (seamAt)                                       |     1 |     3 | medium   |
| D42 | A span resize indirectly changes the height of a resize-locked sibling                                         | src/layout/grid/resize.ts:155 (dispatchGrid)                               |     1 |     1 | medium   |
| D43 | Adding a column track list silently removes the configured row cap                                             | src/layout/grid/strategy.ts:48 (gridStrategy.configConflicts)              |     1 |     1 | medium   |
| D44 | Growing a span to an intermediate value can hide a sibling even though the advertised maximum span fits        | src/layout/grid/resize.ts:142 (dispatchGrid)                               |     2 |     4 | high     |
| D45 | An end-justified share seam advertises it can move while its position stays fixed                              | src/layout/grid/seams.ts:104 (seamAt)                                      |     2 |     2 | medium   |
| D46 | A span handle is exposed even when it cannot safely resize in either direction                                 | src/layout/grid/resize.ts:64 (spanLimits)                                  |     2 |     1 | low      |
| D47 | A tracked seam grabbed off-center jumps to the pointer instead of keeping the grab offset                      | src/layout/grid/seams.ts:209 (draggedTracks)                               |     2 |     1 | low      |
| D48 | The chosen weight scale makes share seams drop repeated keyboard steps                                         | src/layout/grid/seams.ts:249 (draggedTracks)                               |     2 |     2 | low      |
| D49 | A pixel seam between share tracks moves only part of the pointer distance during drag                          | src/layout/grid/seams.ts:212 (draggedTracks)                               |     3 |     2 | medium   |
| D50 | An end-aligned seam resizes an unused column and does not move                                                 | src/layout/grid/seams.ts:58 (seamAt)                                       |     3 |     3 | medium   |
| D51 | The grid preview accepts a same-parent cell drop that the drag engine rejects                                  | src/layout/grid/strategy.ts:67 (gridStrategy.getDropPreview)               |     3 |     2 | medium   |
| D52 | A distributed gap lets a track seam resize a resize-locked spanning pane                                       | src/layout/grid/seams.ts:150 (trackSeams)                                  |     3 |     1 | medium   |
| D53 | Under center justification, a seam moves less than the pointer when the trailing share columns are empty       | src/layout/grid/seams.ts:55 (seamAt)                                       |     4 |     1 | medium   |
| D54 | A cell drop in a compact grid can push an existing pane into the cell the pointer targeted                     | src/layout/grid/strategy.ts:105 (gridStrategy.cellAt)                      |     4 |     1 | medium   |
| D55 | A one-row grid that has room to add columns can expose no horizontal span resize handle                        | src/layout/grid/resize.ts:39 (spanLimits)                                  |     4 |     2 | medium   |
| D56 | Dragging a pixel row seam can evict a share row even though that row's minimum still fits                      | src/layout/grid/seams.ts:77 (seamAt)                                       |     4 |     1 | medium   |
| D57 | An end-aligned separator announces a different track from the one it actually resizes                          | src/layout/grid/seams.ts:167 (trackSeams)                                  |     4 |     1 | medium   |
| D58 | Grid canAccept counts compact cells that are already occupied as free capacity                                 | src/layout/grid/strategy.ts:54 (gridStrategy.canAccept)                    |     4 |     2 | medium   |
