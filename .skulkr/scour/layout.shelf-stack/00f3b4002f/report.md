# layout.shelf-stack: saturation

Repeated blind reviews of the area `layout.shelf-stack` (6 files, 768 lines) at the frozen commit
`00f3b4002f`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.27. `skulkr scour report layout.shelf-stack` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.24 |    $0.02 |     1.6 |
|   2 | codex  |        9 |   1 |       11 |   3 |   8 |       11.3 |    0.3 |     2.5% | $0.46 |    $0.06 |     1.9 |
|   3 | codex  |        6 |   0 |       11 |   3 |   2 |       12.5 |    1.5 |     7.2% | $0.40 |    $0.10 |     1.9 |
|   4 | codex  |        5 |   2 |       13 |   5 |   2 |       17.7 |    4.7 |    13.2% | $0.35 |    $0.11 |     2.1 |
|   5 | codex  |        5 |   2 |       15 |   5 |   4 |       17.5 |    2.5 |    10.2% | $0.36 |    $0.12 |     2.2 |
|   6 | codex  |        5 |   1 |       16 |   6 |   3 |       21.0 |    5.0 |    12.5% | $0.32 |    $0.13 |     1.7 |
|   7 | codex  |        5 |   3 |       19 |   9 |   3 |       30.6 |   11.6 |    18.0% | $0.32 |    $0.13 |     1.7 |
|   8 | codex  |        5 |   2 |       21 |  10 |   4 |       31.9 |   10.9 |    17.9% | $0.36 |    $0.13 |     1.8 |
|   9 | codex  |        4 |   0 |       21 |   9 |   4 |       30.0 |    9.0 |    15.0% | $0.40 |    $0.15 |     1.9 |
|  10 | codex  |        5 |   1 |       22 |   9 |   4 |       31.1 |    9.1 |    13.9% | $0.36 |    $0.16 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        8 |        9.1 |    1.1 |    12.9% |       – |
| all sources | Chao2     |        10 |       22 |       10.0 |    9.1 |    13.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                   | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | A hide bury can restore some panes and then throw before hiding the victim                                                                               | src/layout/seam-bury.ts:196 (commitBury)                |     1 |    10 | medium   |
| D2  | A hide bury can leave dragged sizes in place under publication throttling                                                                                | src/layout/seam-bury.ts:186 (commitBury)                |     1 |     1 | medium   |
| D3  | A hide bury can skip restoring a controlled pane whose last resize is still queued                                                                       | src/layout/seam-bury.ts:195 (commitBury)                |     1 |     1 | medium   |
| D4  | A bounded shelf rejects an item that fits turned in the current row                                                                                      | src/layout/shelf.ts:77 (shelfStrategy.layout)           |     1 |     3 | medium   |
| D5  | Split previews omit sizing hints that the committed split uses                                                                                           | src/layout/split-preview.ts:26 (splitPreviewPlacements) |     1 |     3 | medium   |
| D6  | Split previews lose the original slot's stacking level                                                                                                   | src/layout/split-preview.ts:35 (splitPreviewPlacements) |     1 |     2 | medium   |
| D7  | Stacked tab bars can extend outside their reported band                                                                                                  | src/layout/stack.ts:86 (stackBands)                     |     1 |     3 | medium   |
| D8  | Sparse frozen cells hide a seam through uncovered rows                                                                                                   | src/layout/sticky.ts:38 (frozenBands)                   |     1 |     9 | medium   |
| D9  | A hide bury overwrites unrelated size changes made after the gesture began                                                                               | src/layout/seam-bury.ts:185 (commitBury)                |     1 |     5 | medium   |
| D10 | A one-pane split preview leaves the original target visible under the incoming pane                                                                      | src/layout/split-preview.ts:36 (splitPreviewPlacements) |     1 |     2 | medium   |
| D11 | An armed seam stays armed after both of its ends become pinned                                                                                           | src/layout/seam-bury.ts:85 (trackBury)                  |     2 |     1 | low      |
| D12 | Split previews leave out the deprecated placement alias that the committed split strategy receives                                                       | src/layout/split-preview.ts:37 (splitPreviewPlacements) |     4 |     2 | medium   |
| D13 | An armed seam stays armed after the user drags the pane back above its floor, so the pane can still be destroyed                                         | src/layout/seam-bury.ts:85 (trackBury)                  |     4 |     3 | medium   |
| D14 | Split preview sizes the new group from the target child's old slot rather than the slot the committed split gives it                                     | src/layout/split-preview.ts:43 (splitPreviewPlacements) |     5 |     1 | medium   |
| D15 | An empty sticky pane's band clips a seam that should stay visible                                                                                        | src/layout/sticky.ts:78 (clipUnderBand)                 |     5 |     1 | low      |
| D16 | Live split preview lays out the dragged pane with sizing hints that its committed wrapper does not carry, so the preview and the committed layout differ | src/layout/split-preview.ts:36 (splitPreviewPlacements) |     6 |     1 | medium   |
| D17 | A rotated item opens a taller bounded shelf even when it could start the next shelf upright                                                              | src/layout/shelf.ts:81 (shelfStrategy.layout)           |     7 |     2 | low      |
| D18 | Split preview flattens the child depths that the split strategy produces                                                                                 | src/layout/split-preview.ts:49 (splitPreviewPlacements) |     7 |     1 | low      |
| D19 | A fast reversal subtracts the old overshoot from the push at the opposite clamp                                                                          | src/layout/seam-bury.ts:74 (trackBury)                  |     7 |     3 | medium   |
| D20 | Split previews discard a strategy's null initial state, so the preview does not start from the state the strategy declares                               | src/layout/split-preview.ts:42 (splitPreviewPlacements) |     8 |     3 | low      |
| D21 | Skyline's documented rotation tie-break is not the one its layout actually applies                                                                       | src/layout/skyline.ts:83 (skylineStrategy)              |     8 |     1 | low      |
| D22 | A placement observer that runs during a seam hide can leave the hide half committed                                                                      | src/layout/seam-bury.ts:224 (commitBury)                |    10 |     1 | medium   |
