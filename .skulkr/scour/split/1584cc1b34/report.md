# split: saturation

Repeated blind reviews of the area `split` (8 files, 1166 lines) at the frozen commit
`1584cc1b34`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: D33 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr ledger report split` rewrites this file from the ledger.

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
|   7 | codex  |        3 |   3 |       21 |  16 |   1 |       72.4 |   51.4 |    49.0% | $0.39 |    $0.16 |     2.7 |
|   8 | codex  |        5 |   1 |       22 |  13 |   5 |       36.8 |   14.8 |    31.7% | $0.48 |    $0.18 |     2.9 |
|   9 | codex  |        3 |   0 |       22 |  12 |   4 |       38.0 |   16.0 |    27.7% | $0.49 |    $0.20 |     3.3 |
|  10 | codex  |        4 |   0 |       22 |  11 |   3 |       40.2 |   18.2 |    23.6% | $0.43 |    $0.22 |     2.8 |
|  11 | codex  |        3 |   3 |       25 |  14 |   3 |       54.7 |   29.7 |    28.6% | $0.58 |    $0.22 |     4.4 |
|  12 | codex  |        4 |   2 |       27 |  15 |   4 |       52.8 |   25.8 |    28.6% | $0.51 |    $0.22 |     4.3 |
|  13 | codex  |        6 |   2 |       29 |  15 |   5 |       49.8 |   20.8 |    25.8% | $0.54 |    $0.22 |     4.2 |
|  14 | codex  |        5 |   1 |       30 |  16 |   3 |       69.6 |   39.6 |    26.4% | $0.58 |    $0.24 |     5.3 |
|  15 | codex  |        3 |   0 |       30 |  16 |   3 |       69.8 |   39.8 |    25.5% | $0.49 |    $0.25 |     3.5 |
|  16 | codex  |        4 |   0 |       30 |  16 |   3 |       70.0 |   40.0 |    24.4% | $0.46 |    $0.27 |     2.6 |
|  17 | codex  |        4 |   3 |       33 |  19 |   3 |       89.6 |   56.6 |    27.8% | $0.59 |    $0.26 |     3.3 |
|  18 | codex  |        4 |   1 |       34 |  18 |   5 |       64.6 |   30.6 |    24.9% | $0.47 |    $0.27 |     2.8 |
|  19 | codex  |        5 |   1 |       35 |  18 |   4 |       73.4 |   38.4 |    23.7% | $0.63 |    $0.28 |     3.3 |
|  20 | codex  |        7 |   4 |       39 |  22 |   3 |      115.6 |   76.6 |    27.1% | $0.62 |    $0.26 |     3.5 |
|  21 | codex  |        4 |   2 |       41 |  23 |   4 |      104.0 |   63.0 |    27.2% | $0.56 |    $0.27 |     3.1 |
|  22 | codex  |        5 |   1 |       42 |  24 |   4 |      110.7 |   68.7 |    27.2% | $0.70 |    $0.28 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       12 |       23.7 |   11.7 |    33.1% |       – |
| all sources | Chao2     |        22 |       42 |       22.0 |   68.7 |    27.2% |       – |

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
| D22 | A strict wrap can commit even when its parent collapses the new wrapper below the requested floor            | src/split/fit.ts:240 (assertSplitFits)                                      |     7 |    12 | medium   |
| D23 | Strict root reconfiguration can validate against a different strategy than the one the host renders          | src/split/fit.ts:253 (assertSplitFits)                                      |     8 |     3 | medium   |
| D24 | A strict wrap can reject a replacement that fits beside measured content                                     | src/split/fit.ts:235 (holderLayout)                                         |    11 |     1 | medium   |
| D25 | A strict split rejects a collapsed pane when the registered strip delegates to the built-in strip            | src/split/fit.ts:114 (customShortfall)                                      |    11 |     5 | medium   |
| D26 | A strict flatten can accept undersized panes from a registered row                                           | src/split/fit.ts:415 (flattenShortfall)                                     |    11 |     5 | medium   |
| D27 | Strict root reconfiguration succeeds when the mounted host cannot lay out the new strategy                   | src/split/fit.ts:104 (customLayout)                                         |    12 |     5 | medium   |
| D28 | A strict split can reject against a nested cap calculated from stale host measurements                       | src/split/limits.ts:63 (assertCapsAllow)                                    |    12 |     1 | medium   |
| D29 | Strict wrapping can succeed after a departure hook moves the original pane elsewhere                         | src/split/fit.ts:334 (assertSplitFits)                                      |    13 |     1 | medium   |
| D30 | Strict two-axis splits reuse the first column's capacity for later columns                                   | src/split/fit.ts:151 (columnsPlacementShortfall)                            |    13 |     1 | low      |
| D31 | A carried zoom key vetoes a strict flatten even when the registered row draws every pane                     | src/split/fit.ts:381 (flattenShortfall)                                     |    14 |     1 | low      |
| D32 | A headless strict flatten can pass without asking the registered row renderer                                | src/split/fit.ts:494 (flattenShortfall)                                     |    17 |     4 | medium   |
| D33 | A strict two-axis split uses different measurements for its column widths and their contents                 | src/split/fit.ts:155 (columnsPlacementShortfall)                            |    17 |     5 | medium   |
| D34 | A second view can veto a strict split on panes it never draws                                                | src/split/limits.ts:87 (shownChildren)                                      |    17 |     1 | medium   |
| D35 | A departure hook can leave a non-strict split missing its original pane                                      | src/split/apply.ts:123 (applyWrap)                                          |    18 |     4 | medium   |
| D36 | Wrapping clears a fresh pin set by a departure hook                                                          | src/split/group.ts:128 (moveIntoSplit)                                      |    19 |     1 | low      |
| D37 | Slot-budget flattening ignores undersized panes in the known built-in row                                    | src/split/fit.ts:502 (flattenShortfall)                                     |    20 |     1 | medium   |
| D38 | A strict two-axis split throws a TypeError when a hook hides a new column                                    | src/split/fit.ts:178 (columnsPlacementShortfall)                            |    20 |     1 | medium   |
| D39 | Unsplit picks the wrong previous tab in a stack                                                              | src/split/apply.ts:231 (unsplitNode)                                        |    20 |     1 | medium   |
| D40 | Unsplit can destroy an unrelated pane moved into the group by a depart hook                                  | src/split/apply.ts:234 (unsplitNode)                                        |    20 |     2 | high     |
| D41 | A strict slot-budget flatten can reject a registered row using strip rules it does not implement             | src/split/fit.ts:491 (flattenShortfall)                                     |    21 |     1 | medium   |
| D42 | Strict admission runs built-in grid geometry for a registered grid when a pane is collapsed                  | src/split/fit.ts:416 (assertSplitFits)                                      |    21 |     1 | low      |
| D43 | Strict admission falls back to a renderer missing from the enclosing host's registry                         | src/split/fit.ts:96 (resolveSplitLayout)                                    |    22 |     1 | medium   |
