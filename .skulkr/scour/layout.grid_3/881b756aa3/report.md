# layout.grid_3: saturation

Repeated blind reviews of the area `layout.grid_3` (6 files, 1149 lines) at the frozen commit
`881b756aa3`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D97 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr scour report layout.grid_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.44 |    $0.15 |     2.6 |
|   2 | codex  |        3 |   3 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.39 |    $0.14 |     2.0 |
|   3 | codex  |        3 |   1 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $0.45 |    $0.18 |     2.4 |
|   4 | codex  |        3 |   2 |        9 |   7 |   2 |       18.2 |    9.2 |    53.5% | $0.40 |    $0.19 |     1.9 |
|   5 | codex  |        3 |   3 |       12 |  10 |   2 |       32.0 |   20.0 |    64.9% | $0.38 |    $0.17 |     2.0 |
|   6 | codex  |        3 |   2 |       14 |  11 |   3 |       30.8 |   16.8 |    58.3% | $0.45 |    $0.18 |     2.6 |
|   7 | codex  |        5 |   5 |       19 |  16 |   3 |       55.6 |   36.6 |    68.4% | $0.43 |    $0.16 |     2.7 |
|   8 | codex  |        2 |   1 |       20 |  17 |   2 |       83.2 |   63.2 |    68.5% | $0.44 |    $0.17 |     3.1 |
|   9 | codex  |        3 |   1 |       21 |  17 |   2 |       85.2 |   64.2 |    61.2% | $0.47 |    $0.18 |     2.7 |
|  10 | codex  |        4 |   1 |       22 |  17 |   3 |       65.3 |   43.4 |    52.8% | $0.42 |    $0.19 |     2.0 |
|  11 | codex  |        4 |   1 |       23 |  16 |   5 |       46.3 |   23.3 |    43.0% | $0.38 |    $0.20 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        32 |       85 |      145.0 |   60.0 |    34.7% |       – |
| all sources | Chao2     |        32 |       85 |       11.0 |   60.0 |    34.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                            | where                                                                      | first | codex | severity |
|------|-------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1   | Sticky spans overlap the next sticky track                                                                        | src/layout/grid.ts:887 (stickCells)                                        |     – |     0 | medium   |
| D2   | A celled child can take the last slot from a pinned child                                                         | src/layout/grid.ts:393 (resolveTiling)                                     |     – |     0 | medium   |
| D3   | A later pinned child wins a contested explicit cell                                                               | src/layout/grid.ts:393 (resolveTiling)                                     |     – |     0 | medium   |
| D4   | Share-track resize writes the wrong widths when a track starts at its floor                                       | src/layout/grid.ts:1026 (draggedTracks)                                    |     – |     0 | medium   |
| D5   | A pixel track seam can resize a child whose resize lock is set                                                    | src/layout/grid.ts:951 (trackSeams)                                        |     – |     0 | medium   |
| D6   | Sticky cells scroll away from their span resize handles                                                           | src/layout/grid.ts:904 (stickCells)                                        |     – |     0 | medium   |
| D7   | Cell drops can commit a span that overlaps an existing explicit cell                                              | src/layout/grid.ts:1202 (cellAt)                                           |     – |     0 | medium   |
| D8   | Same-parent reorder previews reject drops the engine accepts                                                      | src/layout/grid.ts:1185 (getDropPreview)                                   |     – |     0 | medium   |
| D9   | Share tracks report overflow even when every track's floor fits                                                   | src/layout/grid.ts:527 (trackSizes)                                        |     – |     0 | medium   |
| D10  | An uncapped grid withholds a pane that would fit if more columns were added                                       | src/layout/grid.ts:404 (resolveTiling)                                     |     – |     0 | medium   |
| D11  | Home and End move a grid span by only one cell instead of to the limit                                            | src/layout/grid.ts:1252 (dispatchAffordance)                               |     – |     0 | medium   |
| D12  | Pixel seams under end justification drift away from the pointer during drag                                       | src/layout/grid.ts:1004 (draggedTracks)                                    |     – |     0 | medium   |
| D13  | Config validation warns when both documented grid caps are set together                                           | src/layout/grid.ts:1167 (gridStrategy configConflicts)                     |     – |     0 | low      |
| D14  | Dragging a share seam can make the combined width of the two tracks it resizes grow                               | src/layout/grid.ts:830 (seamAt)                                            |     – |     0 | medium   |
| D15  | Under center justification, an overflowing track shrinks faster than the pointer moves while dragging its seam    | src/layout/grid.ts:892 (seamAt)                                            |     – |     0 | medium   |
| D16  | Pixel seam resize limits use configured widths for collapsed tracks instead of their rail size                    | src/layout/grid.ts:900 (seamAt)                                            |     – |     0 | medium   |
| D17  | A cell excluded by the row cap still squeezes every valid column                                                  | src/layout/grid.ts:389 (resolveTiling)                                     |     – |     0 | medium   |
| D18  | A cell drop can place the incoming child below the pixel row cutoff, so it disappears                             | src/layout/grid.ts:1375 (cellAt)                                           |     – |     0 | medium   |
| D19  | A pixel seam cannot move when all of the remaining share space lies before it                                     | src/layout/grid.ts:884 (seamAt), src/layout/grid.ts:1116 (draggedTracks)   |     – |     0 | medium   |
| D20  | Resizing one span axis can overwrite a change on the other axis that has not been published yet                   | src/layout/grid.ts:1450 (dispatchAffordance)                               |     – |     0 | medium   |
| D21  | A same-grid cell drop preview can resolve a collision in the opposite order from the commit                       | src/layout/grid.ts:1353 (getDropPreview), src/layout/grid.ts:1361 (layout) |     – |     0 | medium   |
| D22  | Shrinking a flowing span through its affordance can evict a sibling from the grid                                 | src/layout/grid.ts:1443 (dispatchAffordance)                               |     – |     0 | medium   |
| D23  | A pixel seam drag can write a track width outside the maximum the seam reports                                    | src/layout/grid.ts:1136 (draggedTracks)                                    |     – |     0 | low      |
| D24  | An end-aligned seam resizes the wrong track while the grid overflows                                              | src/layout/grid/seams.ts:59 (seamAt)                                       |     – |     0 | medium   |
| D25  | A collapsed rail removes the resize handle from the open track before it                                          | src/layout/grid/seams.ts:147 (trackSeams)                                  |     – |     0 | medium   |
| D26  | Compact cell hit-testing accepts a span the compact grid cannot place                                             | src/layout/grid/strategy.ts:86 (cellAt)                                    |     – |     0 | medium   |
| D27  | A tracked row resize can grow through another row's minimum and unplace it                                        | src/layout/grid/seams.ts:72 (seamAt)                                       |     – |     0 | medium   |
| D28  | Adding a column track list silently removes the configured row cap                                                | src/layout/grid/strategy.ts:48 (gridStrategy.configConflicts)              |     – |     0 | medium   |
| D29  | An end-justified share seam advertises it can move while its position stays fixed                                 | src/layout/grid/seams.ts:104 (seamAt)                                      |     – |     0 | medium   |
| D30  | A tracked seam grabbed off-center jumps to the pointer instead of keeping the grab offset                         | src/layout/grid/seams.ts:209 (draggedTracks)                               |     – |     0 | low      |
| D31  | The chosen weight scale makes share seams drop repeated keyboard steps                                            | src/layout/grid/seams.ts:249 (draggedTracks)                               |     – |     0 | low      |
| D32  | A pixel seam between share tracks moves only part of the pointer distance during drag                             | src/layout/grid/seams.ts:212 (draggedTracks)                               |     – |     0 | medium   |
| D33  | An end-aligned seam resizes an unused column and does not move                                                    | src/layout/grid/seams.ts:58 (seamAt)                                       |     – |     0 | medium   |
| D34  | The grid preview accepts a same-parent cell drop that the drag engine rejects                                     | src/layout/grid/strategy.ts:67 (gridStrategy.getDropPreview)               |     – |     0 | medium   |
| D35  | A distributed gap lets a track seam resize a resize-locked spanning pane                                          | src/layout/grid/seams.ts:150 (trackSeams)                                  |     – |     0 | medium   |
| D36  | Under center justification, a seam moves less than the pointer when the trailing share columns are empty          | src/layout/grid/seams.ts:55 (seamAt)                                       |     – |     0 | medium   |
| D37  | A cell drop in a compact grid can push an existing pane into the cell the pointer targeted                        | src/layout/grid/strategy.ts:105 (gridStrategy.cellAt)                      |     – |     0 | medium   |
| D38  | Dragging a pixel row seam can evict a share row even though that row's minimum still fits                         | src/layout/grid/seams.ts:77 (seamAt)                                       |     – |     0 | medium   |
| D39  | An end-aligned separator announces a different track from the one it actually resizes                             | src/layout/grid/seams.ts:167 (trackSeams)                                  |     – |     0 | medium   |
| D40  | Grid canAccept counts compact cells that are already occupied as free capacity                                    | src/layout/grid/strategy.ts:54 (gridStrategy.canAccept)                    |     – |     0 | medium   |
| D41  | Under between justification, dragging a share seam at the occupied edge moves it opposite to the pointer          | src/layout/grid/seams.ts:278 (draggedTracks)                               |     – |     0 | medium   |
| D42  | A share seam can resize a resize-locked pane through a distributed gap                                            | src/layout/grid/seams.ts:181 (trackSeams)                                  |     – |     0 | medium   |
| D43  | Cell targeting accepts a drop for a pane whose own height floor pushes it past the cutoff, so the pane disappears | src/layout/grid/strategy.ts:169 (cellAt)                                   |     – |     0 | medium   |
| D44  | The fast preview path and the normal preview path give different results for the same in-grid cell move           | src/layout/grid/strategy.ts:86 (getDropPreview)                            |     – |     0 | medium   |
| D45  | A share seam moves less than the pointer during drag when one of its columns is unused                            | src/layout/grid/seams.ts:257 (draggedTracks)                               |     – |     0 | medium   |
| D46  | Fixed-height overflow can make a content-sized host see two different grid row counts                             | src/layout/grid/tiling.ts:171 (gridTiling)                                 |     3 |     1 | low      |
| D47  | A resize-locked share track sitting at its floor blocks a pixel seam even though the seam cannot resize it        | src/layout/grid/seams.ts:178 (trackSeams)                                  |     – |     0 | medium   |
| D48  | A compact cell drop that targets a panel's lower rows does not displace that panel                                | src/layout/grid/strategy.ts:141 (gridStrategy.cellAt)                      |     – |     0 | medium   |
| D49  | Headless grid focus can select a collapsed container                                                              | src/layout/grid/strategy.ts:64 (gridStrategy.shownChildren)                |     – |     0 | medium   |
| D50  | Under center justification, a share-track seam moves only half as far as the pointer during drag                  | src/layout/grid/seams.ts:277 (draggedTracks)                               |     – |     0 | medium   |
| D51  | The drop preview accepts an incoming child that the grid could not actually pack                                  | src/layout/grid/strategy.ts:86 (getDropPreview)                            |     – |     0 | medium   |
| D52  | During its own drag, an end-aligned pixel seam switches which tracks it resizes                                   | src/layout/grid/seams.ts:66 (seamAt)                                       |     – |     0 | medium   |
| D53  | Following the content-sizing recipe gives an empty grid a negative height                                         | src/layout/grid/tiling.ts:170 (gridTiling)                                 |     – |     0 | low      |
| D54  | The tiling API docs do not mention the viewport that fit orientation needs                                        | src/layout/grid/tiling.ts:152 (gridTiling)                                 |     – |     0 | low      |
| D55  | An empty grid skips the config validation that the tiling API promises                                            | src/layout/grid/tiling.ts:170 (gridTiling)                                 |     – |     0 | low      |
| D56  | Share seams stay focusable even when both of their tracks are already at their floor and cannot move              | src/layout/grid/seams.ts:115 (seamAt)                                      |     – |     0 | low      |
| D57  | A cell drop can target space that a sticky heading covers                                                         | src/layout/grid/strategy.ts:107 (cellAt)                                   |     – |     0 | medium   |
| D58  | A compact grid can give the last capacity slot to an unpinned pane instead of a pinned one                        | src/layout/grid/tiling.ts:73 (resolveTiling)                               |     – |     0 | medium   |
| D59  | Empty trailing pixel columns prevent an occupied column's seam from growing it                                    | src/layout/grid/seams.ts:83 (seamAt)                                       |     – |     0 | medium   |
| D60  | Bounded grid admission scans span pairs on every pointermove                                                      | src/layout/grid/strategy.ts:83 (gridStrategy.canAccept)                    |     – |     0 | medium   |
| D61  | Strict cell drops reject spans that can fit after the destination grows                                           | src/layout/grid/strategy.ts:153 (gridStrategy.cellAt)                      |     – |     0 | medium   |
| D62  | Resizing a tracked row can change the size of a resize-locked pane                                                | src/layout/grid/seams.ts:191 (trackSeams)                                  |     – |     0 | medium   |
| D63  | An unused share column disables resize between end-aligned pixel columns                                          | src/layout/grid/seams.ts:63 (seamAt)                                       |     – |     0 | medium   |
| D64  | Shrinking an overlapping row track can cull the row below it                                                      | src/layout/grid/seams.ts:70 (seamAt)                                       |     – |     0 | medium   |
| D65  | Grid config diagnostics flag a capacity conflict that layout accepts                                              | src/layout/grid/strategy.ts:76 (gridStrategy.configConflicts)              |     – |     0 | low      |
| D66  | A fragmented grid can add an unnecessary column and shrink every pane                                             | src/layout/grid/tiling.ts:84 (resolveTiling)                               |     – |     0 | medium   |
| D67  | Resizing a tracked row can make the seam jump when a hidden row starts to fit                                     | src/layout/grid/seams.ts:97 (seamAt)                                       |     – |     0 | medium   |
| D68  | Compact grid admission sorts and walks span widths on every pointermove                                           | src/layout/grid/strategy.ts:83 (gridStrategy.canAccept)                    |     – |     0 | medium   |
| D69  | Tilted column seams scroll away from frozen heading rows                                                          | src/layout/grid/sticky.ts:86 (stickCells)                                  |     – |     0 | medium   |
| D70  | Compact cell-drop displacement cannot target a flowed panel below the first row                                   | src/layout/grid/strategy.ts:193 (gridStrategy.cellAt)                      |     – |     0 | medium   |
| D71  | Track seams start below the leading edge of overlapping tracks                                                    | src/layout/grid/seams.ts:178 (trackSeams)                                  |     – |     0 | medium   |
| D72  | The End key stops short of a fractional pixel track maximum                                                       | src/layout/grid/seams.ts:276 (draggedTracks)                               |     – |     0 | low      |
| D73  | Incoming previews can replace an existing pane when the optional reorder flag is omitted                          | src/layout/grid/strategy.ts:32 (previewLayout)                             |     – |     0 | low      |
| D74  | Arrow keys move a distributed share seam opposite the pointer                                                     | src/layout/grid/seams.ts:271 (draggedTracks)                               |     – |     0 | medium   |
| D75  | A cell drop is rejected before it can move a culled pane out of its footprint                                     | src/layout/grid/strategy.ts:137 (cellAt)                                   |     – |     0 | medium   |
| D76  | A track seam can grow a row out of view beside a gap-only collapsed pane                                          | src/layout/grid/seams.ts:89 (seamAt)                                       |     – |     0 | medium   |
| D77  | Warped horizontal seams borrow sticky offsets from unrelated rows                                                 | src/layout/grid/sticky.ts:90 (stickCells)                                  |     – |     0 | medium   |
| D78  | Split row seams lose the frozen-column inset                                                                      | src/layout/grid/sticky.ts:91 (stickCells)                                  |     – |     0 | medium   |
| D79  | End-aligned overflowing tracks advertise a size range but dispatch a position range                               | src/layout/grid/seams.ts:226 (trackSeams)                                  |     – |     0 | medium   |
| D80  | A share seam can resize a locked spanning pane between equal-width endpoints                                      | src/layout/grid/seams.ts:215 (trackSeams)                                  |     – |     0 | low      |
| D81  | Dragging a row seam can widen a resize-locked pane when a culled row returns                                      | src/layout/grid/seams.ts:216 (trackSeams)                                  |     – |     0 | medium   |
| D82  | Grid visibility reports children as shown before it knows how many fixed-width columns fit                        | src/layout/grid/strategy.ts:88 (gridStrategy.shownChildren)                |     – |     0 | medium   |
| D83  | Growing a pixel track with an overlapping gap can exceed the viewport                                             | src/layout/grid/seams.ts:96 (seamAt)                                       |     – |     0 | medium   |
| D84  | Capacity rejects a drop that fits after an edge span is clipped                                                   | src/layout/grid.ts:327 (fitsCapacity)                                      |     – |     0 | medium   |
| D85  | Compact drop acceptance undercounts spans that move up from their saved rows, so it accepts drops that do not fit | src/layout/grid.ts:330 (fitsCapacity)                                      |     – |     0 | medium   |
| D86  | A pixel seam remains draggable immediately before a collapsed track                                               | src/layout/grid/seams.ts:56 (seamAt)                                       |     1 |     1 | medium   |
| D87  | Unoccupied trailing tracks block growth of a visible pixel column                                                 | src/layout/grid/seams.ts:91 (seamAt)                                       |     1 |     1 | medium   |
| D88  | An overlapping track can put the next frozen column outside the viewport                                          | src/layout/grid/sticky.ts:25 (stickyInsets)                                |     1 |     2 | low      |
| D89  | An incoming pane dropped on an empty cell can make a visible resident pane disappear                              | src/layout/grid/strategy.ts:255 (gridStrategy.cellAt)                      |     2 |     1 | medium   |
| D90  | An overlapping sticky span and its trailing track seam use different anchors                                      | src/layout/grid/sticky.ts:60 (stickCells)                                  |     2 |     4 | medium   |
| D91  | Grid config diagnostics do not report that a fixed cell width overrides orientation                               | src/layout/grid/strategy.ts:84 (gridStrategy.configConflicts)              |     2 |     1 | low      |
| D92  | A row seam stops short when shrinking its row brings the next row into view                                       | src/layout/grid/seams.ts:372 (extentAt)                                    |     3 |     1 | medium   |
| D93  | End-aligned seams disappear when a preceding track overlaps the trailing track                                    | src/layout/grid/seams.ts:102 (seamAt)                                      |     4 |     1 | medium   |
| D94  | A zero-delta resize rounds a fractional pixel track and changes the layout                                        | src/layout/grid/seams.ts:336 (draggedTracks)                               |     4 |     1 | low      |
| D95  | A centered pixel seam moves only half the distance requested by the keyboard                                      | src/layout/grid/seams.ts:135 (seamAt)                                      |     5 |     1 | medium   |
| D96  | A track separator between two double-sticky panes cannot be grabbed                                               | src/layout/grid/sticky.ts:81 (stickCells)                                  |     5 |     1 | medium   |
| D97  | A strict cell drop can be previewed with a clipped span                                                           | src/layout/grid/strategy.ts:38 (previewLayout)                             |     5 |     5 | medium   |
| D98  | A direct grid reorder preview ignores its insertion index                                                         | src/layout/grid/strategy.ts:33 (previewLayout)                             |     6 |     2 | medium   |
| D99  | A pixel seam can shrink a resize-locked spanning pane                                                             | src/layout/grid/seams.ts:237 (trackSeams)                                  |     6 |     1 | low      |
| D100 | A row seam can resize a resize-locked pane when an intermediate row returns                                       | src/layout/grid/seams.ts:234 (trackSeams)                                  |     7 |     2 | medium   |
| D101 | A sticky span can move before scrolling begins                                                                    | src/layout/grid/sticky.ts:60 (stickCells)                                  |     7 |     1 | low      |
| D102 | Grid admission accepts an incoming cell that its preview cannot place                                             | src/layout/grid/strategy.ts:87 (gridStrategy.canAccept)                    |     7 |     1 | medium   |
| D103 | An explicit pane rejected by maxItems can shrink every visible cell in fit mode                                   | src/layout/grid/tiling.ts:38 (resolveTiling)                               |     7 |     2 | medium   |
| D104 | A track starting below the documented drag minimum can be resized to another subminimum size                      | src/layout/grid/seams.ts:119 (seamAt)                                      |     7 |     1 | low      |
| D105 | Compact cell hit-testing rejects a drop on a vacant cell that gravity could fit                                   | src/layout/grid/strategy.ts:228 (gridStrategy.cellAt)                      |     8 |     1 | medium   |
| D106 | Shrinking an overlapping pixel column can introduce horizontal overflow                                           | src/layout/grid/seams.ts:119 (seamAt)                                      |     9 |     1 | low      |
| D107 | Between alignment hides a terminal pixel seam that can grow into scroll overflow                                  | src/layout/grid/seams.ts:68 (seamAt)                                       |    10 |     2 | medium   |
| D108 | End alignment removes the last pixel resize seam even when the grid can scroll                                    | src/layout/grid/seams.ts:79 (seamAt)                                       |    11 |     1 | medium   |
