# layout.shelf-stack: saturation

Repeated blind reviews of the area `layout.shelf-stack` (6 files, 768 lines) at the frozen commit
`00f3b4002f`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr scour report layout.shelf-stack` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.24 |    $0.02 |     1.6 |
|   2 | codex  |        9 |   1 |       11 |   3 |   8 |       11.3 |    0.3 |     2.5% | $0.46 |    $0.06 |     1.9 |
|   3 | codex  |        6 |   0 |       11 |   3 |   2 |       12.5 |    1.5 |     7.2% | $0.40 |    $0.10 |     1.9 |
|   4 | codex  |        5 |   2 |       13 |   5 |   2 |       17.7 |    4.7 |    14.6% | $0.35 |    $0.11 |     2.1 |
|   5 | codex  |        5 |   2 |       15 |   5 |   4 |       17.5 |    2.5 |    11.5% | $0.36 |    $0.12 |     2.2 |
|   6 | codex  |        5 |   1 |       16 |   6 |   4 |       19.8 |    3.8 |    14.8% | $0.32 |    $0.13 |     1.7 |
|   7 | codex  |        5 |   3 |       19 |   9 |   4 |       27.7 |    8.7 |    22.4% | $0.32 |    $0.13 |     1.7 |
|   8 | codex  |        5 |   2 |       21 |  10 |   5 |       29.8 |    8.8 |    23.0% | $0.36 |    $0.13 |     1.8 |
|   9 | codex  |        4 |   0 |       21 |   9 |   5 |       28.2 |    7.2 |    19.8% | $0.40 |    $0.15 |     1.9 |
|  10 | codex  |        5 |   1 |       22 |   9 |   5 |       29.3 |    7.3 |    18.6% | $0.36 |    $0.16 |     1.6 |
|  11 | codex  |        7 |   6 |       28 |  14 |   6 |       42.8 |   14.8 |    25.8% | $0.49 |    $0.15 |     3.2 |
|  12 | codex  |        8 |   3 |       31 |  12 |  11 |       37.0 |    6.0 |    17.7% | $0.37 |    $0.14 |     2.1 |
|  13 | codex  |        6 |   1 |       32 |  13 |   6 |       45.0 |   13.0 |    18.9% | $0.45 |    $0.15 |     2.3 |
|  14 | codex  |        4 |   2 |       34 |  15 |   6 |       51.4 |   17.4 |    20.8% | $0.34 |    $0.15 |     1.9 |
|  15 | codex  |        7 |   1 |       35 |  15 |   6 |       52.5 |   17.5 |    18.9% | $0.47 |    $0.16 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       23.8 |    9.8 |    19.1% |       – |
| all sources | Chao2     |        15 |       35 |       15.0 |   17.5 |    18.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                  | where                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | A hide bury can restore some panes and then throw before hiding the victim                                                                                              | src/layout/seam-bury.ts:196 (commitBury)                |     1 |     3 | medium   |
| D2  | A hide bury can leave dragged sizes in place under publication throttling                                                                                               | src/layout/seam-bury.ts:186 (commitBury)                |     1 |     1 | medium   |
| D3  | A hide bury can skip restoring a controlled pane whose last resize is still queued                                                                                      | src/layout/seam-bury.ts:195 (commitBury)                |     1 |     1 | medium   |
| D4  | A bounded shelf rejects an item that fits turned in the current row                                                                                                     | src/layout/shelf.ts:77 (shelfStrategy.layout)           |     1 |     3 | medium   |
| D5  | Split previews omit sizing hints that the committed split uses                                                                                                          | src/layout/split-preview.ts:26 (splitPreviewPlacements) |     1 |     3 | medium   |
| D6  | Split previews lose the original slot's stacking level                                                                                                                  | src/layout/split-preview.ts:35 (splitPreviewPlacements) |     1 |     2 | medium   |
| D7  | Stacked tab bars can extend outside their reported band                                                                                                                 | src/layout/stack.ts:86 (stackBands)                     |     1 |     3 | medium   |
| D8  | Sparse frozen cells hide a seam through uncovered rows                                                                                                                  | src/layout/sticky.ts:38 (frozenBands)                   |     1 |     3 | medium   |
| D9  | A hide bury overwrites unrelated size changes made after the gesture began                                                                                              | src/layout/seam-bury.ts:185 (commitBury)                |     1 |     3 | medium   |
| D10 | A one-pane split preview leaves the original target visible under the incoming pane                                                                                     | src/layout/split-preview.ts:36 (splitPreviewPlacements) |     1 |     2 | medium   |
| D11 | An armed seam stays armed after both of its ends become pinned                                                                                                          | src/layout/seam-bury.ts:85 (trackBury)                  |     2 |     1 | low      |
| D12 | Split previews leave out the deprecated placement alias that the committed split strategy receives                                                                      | src/layout/split-preview.ts:37 (splitPreviewPlacements) |     4 |     2 | medium   |
| D13 | An armed seam stays armed after the user drags the pane back above its floor, so the pane can still be destroyed                                                        | src/layout/seam-bury.ts:85 (trackBury)                  |     4 |     2 | medium   |
| D14 | Split preview sizes the new group from the target child's old slot rather than the slot the committed split gives it                                                    | src/layout/split-preview.ts:43 (splitPreviewPlacements) |     5 |     1 | medium   |
| D15 | An empty sticky pane's band clips a seam that should stay visible                                                                                                       | src/layout/sticky.ts:78 (clipUnderBand)                 |     5 |     1 | low      |
| D16 | Live split preview lays out the dragged pane with sizing hints that its committed wrapper does not carry, so the preview and the committed layout differ                | src/layout/split-preview.ts:36 (splitPreviewPlacements) |     6 |     1 | medium   |
| D17 | A rotated item opens a taller bounded shelf even when it could start the next shelf upright                                                                             | src/layout/shelf.ts:81 (shelfStrategy.layout)           |     7 |     2 | low      |
| D18 | Split preview flattens the child depths that the split strategy produces                                                                                                | src/layout/split-preview.ts:49 (splitPreviewPlacements) |     7 |     3 | low      |
| D19 | A fast reversal subtracts the old overshoot from the push at the opposite clamp                                                                                         | src/layout/seam-bury.ts:74 (trackBury)                  |     7 |     3 | medium   |
| D20 | Split previews discard a strategy's null initial state, so the preview does not start from the state the strategy declares                                              | src/layout/split-preview.ts:42 (splitPreviewPlacements) |     8 |     3 | low      |
| D21 | Skyline's documented rotation tie-break is not the one its layout actually applies                                                                                      | src/layout/skyline.ts:83 (skylineStrategy)              |     8 |     1 | low      |
| D22 | A placement observer that runs during a seam hide can leave the hide half committed                                                                                     | src/layout/seam-bury.ts:224 (commitBury)                |    10 |     1 | medium   |
| D23 | A placement owner that throws during a seam hide leaves some panes restored and the hide only partly applied                                                            | src/layout/seam-bury.ts:265 (commitBury)                |    11 |     5 | medium   |
| D24 | If the target is removed during a gesture, a seam reveal can show a replacement node or throw                                                                           | src/layout/seam-bury.ts:281 (commitReveal)              |    11 |     4 | medium   |
| D25 | Skyline rounds a flush neighbor's edge inward, so a box that fits can be left unplaced                                                                                  | src/layout/skyline.ts:30 (topOver)                      |    11 |     1 | medium   |
| D26 | Headless frozen-band clipping hides parts of a seam that have nothing covering them                                                                                     | src/layout/sticky.ts:53 (frozenBands)                   |    11 |     5 | medium   |
| D27 | On a seam hide, a sibling that replaced a pane during the gesture is given that pane's captured size                                                                    | src/layout/seam-bury.ts:246 (commitBury)                |    11 |     4 | medium   |
| D28 | A stack reports a focusable child even when its tabs take up the whole body                                                                                             | src/layout/stack.ts:127 (shownChildren)                 |    11 |     3 | low      |
| D29 | Rejected wide skyline items repeatedly rescan the same outline                                                                                                          | src/layout/skyline.ts:63 (lowestSpot)                   |    12 |     1 | medium   |
| D30 | Shelf visibility reports sprites smaller than the focusable extent                                                                                                      | src/layout/shelf.ts:57 (shelfStrategy.shownChildren)    |    12 |     1 | low      |
| D31 | Split preview keeps a floating placement that the committed drop clears, so the preview and the committed layout differ                                                 | src/layout/split-preview.ts:27 (splitPreviewPlacements) |    12 |     1 | medium   |
| D32 | A seam hide can leave keyboard focus on a pane that it restores to zero width                                                                                           | src/layout/seam-bury.ts:259 (commitBury)                |    13 |     1 | medium   |
| D33 | A seam reveal shows a pane that a callback moved out of the seam during transaction.begin, because the target is not rechecked after begin                              | src/layout/seam-bury.ts:283 (commitReveal)              |    14 |     1 | low      |
| D34 | A seam hide still commits after its parent's arrangement becomes locked during the gesture                                                                              | src/layout/seam-bury.ts:239 (commitBury)                |    14 |     2 | medium   |
| D35 | Split preview keeps the target pane's collapse extent from the outer parent, which the committed split does not give it, so the preview and the committed layout differ | src/layout/split-preview.ts:36 (splitPreviewPlacements) |    15 |     1 | medium   |
