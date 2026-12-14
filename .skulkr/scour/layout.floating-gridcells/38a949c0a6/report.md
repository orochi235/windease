# layout.floating-gridcells: saturation

Repeated blind reviews of the area `layout.floating-gridcells` (6 files, 1298 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.3%). The next defect should cost about $0.21. `skulkr scour report layout.floating-gridcells` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       14 |  14 |       14 |  14 |   0 |          – |      – |        – | $0.26 |    $0.02 |     2.2 |
|   2 | codex  |       13 |   3 |       17 |   7 |  10 |       18.2 |    1.2 |     6.7% | $0.44 |    $0.04 |     2.2 |
|   3 | codex  |       14 |   2 |       19 |   7 |   2 |       27.2 |    8.2 |    13.3% | $0.46 |    $0.06 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       19 |       27.2 |    8.2 |    13.3% |       – |
| all sources | Chao2     |         3 |       19 |        3.0 |    8.2 |    13.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                       | where                                                | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------|------------------------------------------------------|------:|------:|----------|
| D1  | Largest-empty-rectangle search takes cubic time on staggered obstacles                       | src/layout/empty-rect.ts:52 (largestEmptyRect)       |     1 |     3 | medium   |
| D2  | Floating wrapper drops the hover point before laying out its inner strategy                  | src/layout/floating.ts:301 (compose)                 |     1 |     3 | medium   |
| D3  | A float dragged over an empty inner grid cell is also projected into the grid                | src/layout/floating.ts:317 (compose)                 |     1 |     1 | medium   |
| D4  | Corner mode can keep a float filling its previous zone                                       | src/layout/floating.ts:323 (compose)                 |     1 |     3 | medium   |
| D5  | Floating strategy documentation puts the floating flag in the wrong bag                      | src/layout/floating.ts:272 (floatingStrategy)        |     1 |     1 | low      |
| D6  | Forwarded dispatch reads the outermost state at every nesting level                          | src/layout/forward.ts:120 (forwardInner)             |     1 |     1 | medium   |
| D7  | Compact grids can leave available capacity empty after a collision                           | src/layout/grid-cells.ts:124 (compactCells)          |     1 |     3 | medium   |
| D8  | Same-grid cell preview changes the compacting tie-break order                                | src/layout/grid-drop.ts:16 (projectGridDrop)         |     1 |     3 | medium   |
| D9  | A later celled sibling can block growth it loses to in the actual grid                       | src/layout/grid-reach.ts:112 (spanReacher)           |     1 |     2 | medium   |
| D10 | A flowed item's resize ceiling can make the item disappear                                   | src/layout/grid-reach.ts:228 (spanReacher)           |     1 |     3 | medium   |
| D11 | Uncapped flowed items can have a resize maximum below their current span                     | src/layout/grid-reach.ts:52 (spanReacher)            |     1 |     3 | medium   |
| D12 | A span resize can replace a visible sibling with a previously withheld sibling               | src/layout/grid-reach.ts:134 (probeReach)            |     1 |     3 | medium   |
| D13 | Ordinary removal retains floating coordinates indefinitely                                   | src/layout/floating.ts:455 (float.release)           |     1 |     3 | medium   |
| D14 | Inner placements can draw above the floating layer                                           | src/layout/floating.ts:183 (rectOf)                  |     1 |     3 | medium   |
| D15 | A filled floating item loses its original grab point during a drag                           | src/layout/floating.ts:213 (dragFill)                |     2 |     1 | medium   |
| D16 | The grid resize calculation can withhold a seam from the pinned item that wins the collision | src/layout/grid-reach.ts:63 (spanReacher)            |     2 |     1 | medium   |
| D17 | A rejected wrapped grid preview can replace the incumbent with the dragged item              | src/layout/forward.ts:230 (forwardPreview)           |     2 |     2 | medium   |
| D18 | Fill snapping picks a pane that is hidden underneath another pane                            | src/layout/floating.ts:189 (paneAt)                  |     3 |     1 | medium   |
| D19 | When floating strategies are nested, the inner strategy's drag handle stops working          | src/layout/floating.ts:382 (floatingStrategy.reduce) |     3 |     1 | low      |
