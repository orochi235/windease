# split: saturation

Repeated blind reviews of the area `split` (8 files, 1166 lines) at the frozen commit
`1584cc1b34`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: the next defect would cost about $0.54, over the limit of $0.41 (4× the $0.10 going rate). The next defect should cost about $0.54. `skulkr ledger report split` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.35 |    $0.09 |     2.2 |
|   2 | codex  |        6 |   5 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.63 |    $0.11 |     4.0 |
|   3 | codex  |        4 |   2 |       11 |   9 |   1 |       23.0 |   12.0 |    57.9% | $0.50 |    $0.13 |     2.9 |
|   4 | codex  |        5 |   2 |       13 |   9 |   3 |       23.1 |   10.1 |    38.8% | $0.58 |    $0.16 |     3.1 |
|   5 | codex  |        7 |   2 |       15 |  10 |   1 |       33.0 |   18.0 |    36.6% | $0.56 |    $0.17 |     2.6 |
|   6 | codex  |        4 |   4 |       19 |  14 |   1 |       56.9 |   37.9 |    45.4% | $0.44 |    $0.16 |     2.7 |
|   7 | codex  |        3 |   3 |       22 |  17 |   1 |       80.3 |   58.3 |    50.5% | $0.39 |    $0.16 |     2.7 |
|   8 | codex  |        5 |   1 |       23 |  14 |   5 |       40.1 |   17.1 |    33.4% | $0.48 |    $0.17 |     2.9 |
|   9 | codex  |        3 |   0 |       23 |  13 |   4 |       41.8 |   18.8 |    29.4% | $0.49 |    $0.19 |     3.3 |
|  10 | codex  |        4 |   0 |       23 |  12 |   3 |       44.6 |   21.6 |    25.3% | $0.43 |    $0.21 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |        8.8 |    0.8 |     7.0% |       – |
| all sources | Chao2     |        10 |       23 |       10.0 |   21.6 |    25.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                                       | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A strict flatten can make an existing pane disappear in an unplaced row                                      | src/split/fit.ts:238 (rowFlattenShortfall)                                  |     1 |     1 | medium   |
| D2  | Reconfiguring a grid deletes a compatible capacity setting                                                   | src/split/config.ts:30 (reconfiguredGridPatch)                              |     1 |     5 | medium   |
| D3  | A strict split can refuse a collapsed pane whose actual extent satisfies the requested floor                 | src/split/limits.ts:27 (checkedFloor)                                       |     1 |     1 | medium   |
| D4  | A strict split can admit a nested pane below its new derived minimum                                         | src/split/limits.ts:121 (strictPane)                                        |     1 |     2 | medium   |
| D5  | A split suspends unrelated locks inside strategy hooks                                                       | src/split/apply.ts:33 (splitNode), src/split/apply.ts:239 (unsplitNode)     |     2 |     1 | medium   |
| D6  | Strict flatten measures a resting row during an active drag                                                  | src/split/limits.ts:118 (strictPane)                                        |     2 |     3 | medium   |
| D7  | Strict flatten ignores the viewport recorded by a headless renderer                                          | src/split/fit.ts:303 (flattenShortfall)                                     |     2 |     3 | medium   |
| D8  | Strict flatten misses newly clipped siblings at the leading edge                                             | src/split/fit.ts:245 (rowFlattenShortfall)                                  |     2 |     1 | low      |
| D9  | Splitting the only pane on an assigned page sends the new pane to another page                               | src/split/mode.ts:40 (resolveMode), src/split/fit.ts:279 (flattenShortfall) |     2 |     1 | medium   |
| D10 | Strict splitting can write a minimum height greater than a pane's maximum height                             | src/split/limits.ts:26 (checkedFloor)                                       |     3 |     3 | medium   |
| D11 | A two-axis split can report a width shortage when only height runs out                                       | src/split/fit.ts:123 (columnsPlacementShortfall)                            |     3 |     1 | low      |
| D12 | Strict flatten can leave an existing sibling below its floor when the row uses rowSize                       | src/split/fit.ts:238 (rowFlattenShortfall)                                  |     4 |     1 | medium   |
| D13 | Strict flatten runs the built-in strip layout for custom row strategies instead of the strategy's own layout | src/split/fit.ts:238 (rowFlattenShortfall)                                  |     4 |     1 | medium   |
| D14 | Strict split validates the wrapper's contents even when the parent withholds the wrapper                     | src/split/limits.ts:93 (assertDrawn)                                        |     5 |     1 | medium   |
| D15 | Supplying rowSize bypasses the cross-axis padding check for a strict flatten                                 | src/split/fit.ts:245 (rowFlattenShortfall)                                  |     5 |     1 | low      |
| D16 | Strict wrap can commit a group the parent strategy never places                                              | src/split/fit.ts:240 (assertSplitFits)                                      |     6 |     1 | medium   |
| D17 | Slot-only strict flatten can commit a pane the row strategy always omits                                     | src/split/fit.ts:314 (flattenShortfall)                                     |     6 |     2 | medium   |
| D18 | Changing grid dimensions can activate a carried cap that makes the grid unrenderable                         | src/split/config.ts:41 (reconfiguredGridPatch)                              |     6 |     3 | medium   |
| D19 | Strict flatten overlooks a previously drawn sibling removed by the host filter                               | src/split/row.ts:85 (rowFlattenShortfall)                                   |     6 |     3 | medium   |
| D20 | An unchanged floating pane can block a strict split of the tiled row                                         | src/split/row.ts:100 (rowFlattenShortfall)                                  |     7 |     4 | medium   |
| D21 | A strict full-row split rejects a capacity slot it can reuse from an already withheld sibling                | src/split/fit.ts:289 (flattenShortfall)                                     |     7 |     2 | medium   |
| D22 | A strict wrap can commit even when its parent collapses the new wrapper below the requested floor            | src/split/fit.ts:240 (assertSplitFits)                                      |     7 |     1 | medium   |
| D23 | Strict root reconfiguration can validate against a different strategy than the one the host renders          | src/split/fit.ts:253 (assertSplitFits)                                      |     8 |     3 | medium   |
