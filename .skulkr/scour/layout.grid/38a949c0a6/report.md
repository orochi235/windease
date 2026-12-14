# layout.grid: saturation

Repeated blind reviews of the area `layout.grid` (2 files, 1386 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.69, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (9.8%). The next defect should cost about $0.22. `skulkr scour report layout.grid` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       19 |  19 |       19 |  19 |   0 |          – |      – |        – | $0.22 |    $0.01 |     2.0 |
|   2 | codex  |       18 |   6 |       25 |  13 |  12 |       28.5 |    3.5 |    12.3% | $0.50 |    $0.03 |     2.7 |
|   3 | codex  |       25 |   6 |       31 |  11 |   9 |       35.5 |    4.5 |     9.8% | $0.63 |    $0.04 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       31 |       35.5 |    4.5 |     9.8% |       – |
| all sources | Chao2     |         3 |       31 |        3.0 |    4.5 |     9.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|--------------------------------------------------------|------:|------:|----------|
| D1  | Unplaced mode drops rows that fit at their minimum height                                              | src/layout/grid.ts:714 (gridGeometry)                  |     1 |     3 | high     |
| D2  | Rows removed for height overflow do not remove spans crossing the cutoff                               | src/layout/grid.ts:683 (gridGeometry)                  |     1 |     3 | medium   |
| D3  | Height filtering runs before collapsed rows release their space                                        | src/layout/grid.ts:707 (gridGeometry)                  |     1 |     3 | medium   |
| D4  | Sticky spans overlap the next sticky track                                                             | src/layout/grid.ts:887 (stickCells)                    |     1 |     3 | medium   |
| D5  | Cell hit-testing assigns the next track's first pixels to a shut track                                 | src/layout/grid.ts:924 (trackAt)                       |     1 |     3 | medium   |
| D6  | Capacity rejects a drop that fits after an edge span is clipped                                        | src/layout/grid.ts:327 (fitsCapacity)                  |     1 |     3 | medium   |
| D7  | A celled child can take the last slot from a pinned child                                              | src/layout/grid.ts:393 (resolveTiling)                 |     1 |     1 | medium   |
| D8  | A later pinned child wins a contested explicit cell                                                    | src/layout/grid.ts:393 (resolveTiling)                 |     1 |     2 | medium   |
| D9  | A grid span seam can resize its own panel out of view                                                  | src/layout/grid.ts:1074 (layoutGrid)                   |     1 |     2 | medium   |
| D10 | A grid span seam can push a visible sibling past the pixel height cutoff                               | src/layout/grid.ts:1074 (layoutGrid)                   |     1 |     3 | medium   |
| D11 | The last collapsed track removes a gap that layout still draws                                         | src/layout/grid.ts:634 (heldAxis)                      |     1 |     2 | medium   |
| D12 | Share-track resize writes the wrong widths when a track starts at its floor                            | src/layout/grid.ts:1026 (draggedTracks)                |     1 |     1 | medium   |
| D13 | A pixel track seam can resize a child whose resize lock is set                                         | src/layout/grid.ts:951 (trackSeams)                    |     1 |     3 | medium   |
| D14 | Sticky cells scroll away from their span resize handles                                                | src/layout/grid.ts:904 (stickCells)                    |     1 |     3 | medium   |
| D15 | Incoming drop previews forget the dragged child's existing span                                        | src/layout/grid.ts:1178 (getDropPreview)               |     1 |     3 | medium   |
| D16 | Cell drops can commit a span that overlaps an existing explicit cell                                   | src/layout/grid.ts:1202 (cellAt)                       |     1 |     2 | medium   |
| D17 | Same-parent reorder previews reject drops the engine accepts                                           | src/layout/grid.ts:1185 (getDropPreview)               |     1 |     2 | medium   |
| D18 | A child withheld by the item cap still controls the placed grid's minimum track size                   | src/layout/grid.ts:677 (gridGeometry)                  |     1 |     3 | medium   |
| D19 | Grid collapse disables span resizing on unrelated open tracks                                          | src/layout/grid.ts:1083 (layoutGrid)                   |     1 |     2 | medium   |
| D20 | Share tracks report overflow even when every track's floor fits                                        | src/layout/grid.ts:527 (trackSizes)                    |     2 |     1 | medium   |
| D21 | An uncapped grid withholds a pane that would fit if more columns were added                            | src/layout/grid.ts:404 (resolveTiling)                 |     2 |     2 | medium   |
| D22 | Home and End move a grid span by only one cell instead of to the limit                                 | src/layout/grid.ts:1252 (dispatchAffordance)           |     2 |     2 | medium   |
| D23 | Pixel seams under end justification drift away from the pointer during drag                            | src/layout/grid.ts:1004 (draggedTracks)                |     2 |     2 | medium   |
| D24 | Space-between alignment stops short when a zero-height row removes a gap                               | src/layout/grid.ts:728 (gridGeometry)                  |     2 |     1 | low      |
| D25 | Span bounds are computed with a packing order that ignores pin priority, unlike layout                 | src/layout/grid.ts:1074 (layoutGrid)                   |     2 |     1 | medium   |
| D26 | Config validation warns when both documented grid caps are set together                                | src/layout/grid.ts:1167 (gridStrategy configConflicts) |     3 |     1 | low      |
| D27 | Fit orientation picks column count from items that maxItems already excludes                           | src/layout/grid.ts:302 (resolveDims)                   |     3 |     1 | medium   |
| D28 | Growing a span through its seam evicts a placed sibling and places a previously unplaced child instead | src/layout/grid.ts:1074 (layoutGrid)                   |     3 |     1 | medium   |
| D29 | Dragging a share seam can make the combined width of the two tracks it resizes grow                    | src/layout/grid.ts:830 (seamAt)                        |     3 |     1 | medium   |
| D30 | Resize reach scans every cell of the configured capacity in a sparse grid, not just the occupied ones  | src/layout/grid-room.ts:38 (gridRoom)                  |     3 |     1 | medium   |
| D31 | A collapsed child that spans several tracks renders larger than the rail size it asked for             | src/layout/grid.ts:610 (heldTracks)                    |     3 |     1 | low      |
