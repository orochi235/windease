# core.split-snapshot: saturation

Repeated blind reviews of the area `core.split-snapshot` (5 files, 1531 lines) at the frozen commit
`47810625ac`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D109 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report core.split-snapshot` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       15 |  15 |       15 |  15 |   0 |          – |      – |        – | $0.34 |    $0.02 |     2.7 |
|   2 | codex  |       19 |   6 |       21 |   9 |  12 |       22.7 |    1.7 |     7.4% | $0.56 |    $0.04 |     3.1 |
|   3 | codex  |       19 |   3 |       24 |   8 |   4 |       29.3 |    5.3 |    10.3% | $0.58 |    $0.06 |     3.0 |
|   4 | codex  |        7 |   4 |       28 |  11 |   4 |       39.3 |   11.3 |    15.0% | $0.38 |    $0.07 |     1.6 |
|   5 | codex  |       11 |   4 |       32 |  11 |   7 |       38.9 |    6.9 |    11.9% | $0.55 |    $0.08 |     2.4 |
|   6 | codex  |       15 |   5 |       37 |  13 |   7 |       47.1 |   10.1 |    12.6% | $0.51 |    $0.08 |     2.4 |
|   7 | codex  |        9 |   4 |       41 |  16 |   7 |       56.7 |   15.7 |    14.9% | $0.43 |    $0.08 |     2.5 |
|   8 | codex  |       11 |   2 |       43 |  14 |  10 |       51.6 |    8.6 |    11.2% | $0.47 |    $0.09 |     2.6 |
|   9 | codex  |        9 |   5 |       48 |  19 |   9 |       65.8 |   17.8 |    15.0% | $0.45 |    $0.09 |     2.7 |
|  10 | codex  |        9 |   4 |       52 |  21 |  11 |       70.0 |   18.0 |    15.3% | $0.45 |    $0.09 |     2.8 |
|  11 | codex  |       12 |   2 |       54 |  19 |  13 |       66.6 |   12.6 |    12.4% | $0.45 |    $0.10 |     2.7 |
|  12 | codex  |        6 |   3 |       57 |  22 |  12 |       75.5 |   18.5 |    14.2% | $0.46 |    $0.10 |     3.0 |
|  13 | codex  |        7 |   4 |       61 |  24 |  14 |       80.0 |   19.0 |    14.8% | $0.42 |    $0.10 |     2.2 |
|  14 | codex  |        7 |   5 |       66 |  28 |  15 |       90.3 |   24.3 |    16.8% | $0.47 |    $0.10 |     2.5 |
|  15 | codex  |        7 |   6 |       72 |  33 |  16 |      103.8 |   31.8 |    19.2% | $0.44 |    $0.10 |     2.5 |
|  16 | codex  |        7 |   1 |       73 |  29 |  21 |       91.8 |   18.8 |    15.7% | $0.46 |    $0.10 |     2.6 |
|  17 | codex  |        4 |   4 |       77 |  33 |  21 |      101.4 |   24.4 |    17.8% | $0.50 |    $0.10 |     2.9 |
|  18 | codex  |        5 |   3 |       80 |  34 |  23 |      103.7 |   23.7 |    17.8% | $0.51 |    $0.11 |     2.8 |
|  19 | codex  |        5 |   3 |       83 |  37 |  21 |      113.9 |   30.9 |    19.1% | $0.51 |    $0.11 |     3.3 |
|  20 | codex  |        4 |   1 |       84 |  37 |  22 |      113.6 |   29.6 |    18.7% | $0.48 |    $0.11 |     2.9 |
|  21 | codex  |        7 |   4 |       88 |  39 |  24 |      118.2 |   30.2 |    19.0% | $0.58 |    $0.11 |     3.4 |
|  22 | codex  |        9 |   8 |       96 |  46 |  25 |      136.4 |   40.4 |    21.7% | $0.60 |    $0.11 |     3.4 |
|  23 | codex  |       10 |   3 |       99 |  43 |  30 |      128.5 |   29.5 |    19.1% | $0.57 |    $0.11 |     3.3 |
|  24 | codex  |       12 |   6 |      105 |  48 |  27 |      145.9 |   40.9 |    20.4% | $0.56 |    $0.11 |     3.4 |
|  25 | codex  |        6 |   1 |      106 |  49 |  26 |      150.3 |   44.3 |    20.4% | $0.51 |    $0.12 |     2.4 |
|  26 | codex  |        5 |   5 |      111 |  54 |  26 |      164.9 |   53.9 |    22.1% | $0.56 |    $0.12 |     3.3 |
|  27 | codex  |        6 |   3 |      114 |  54 |  29 |      162.4 |   48.4 |    21.5% | $0.56 |    $0.12 |     3.0 |
|  28 | codex  |        4 |   1 |      115 |  53 |  30 |      160.1 |   45.1 |    20.8% | $0.54 |    $0.12 |     3.0 |
|  29 | codex  |        4 |   2 |      117 |  55 |  29 |      167.4 |   50.4 |    21.3% | $0.56 |    $0.12 |     2.8 |
|  30 | codex  |        7 |   1 |      118 |  53 |  31 |      161.8 |   43.8 |    19.9% | $0.57 |    $0.13 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       13.3 |    1.3 |     9.5% |       – |
| all sources | Chao2     |        30 |      118 |       30.0 |   43.8 |    19.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                              | where                                                               | first | codex | severity |
|------|-----------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1   | Indexed graft leaves a locked subtree attached after throwing                                                                                       | src/snapshot.ts:244 (graft)                                         |     1 |     3 | medium   |
| D2   | Wrapping a grid pane clears the cell that the replacement group should inherit                                                                      | src/split.ts:429 (applyWrap)                                        |     1 |     3 | medium   |
| D3   | Unsplit can pin a surviving pane in a different slot from its group                                                                                 | src/split.ts:549 (unsplitNode)                                      |     1 |     9 | medium   |
| D4   | Strict grid split checks a different column count from the grid it creates                                                                          | src/split.ts:299 (assertSplitFits)                                  |     1 |     3 | medium   |
| D5   | Strict root split ignores the retained spacing and existing panes                                                                                   | src/split.ts:285 (assertSplitFits)                                  |     1 |     4 | medium   |
| D6   | Strict split checks the requested axis even when config overrides it                                                                                | src/split.ts:314 (assertSplitFits)                                  |     1 |     3 | medium   |
| D7   | Flattening multiple panes reverses their order after a pin                                                                                          | src/split.ts:378 (applyFlatten)                                     |     1 |     3 | medium   |
| D8   | Strict two-axis split accepts columns too narrow for their panes                                                                                    | src/split-fit.ts:61 (columnsShortfall)                              |     1 |     9 | medium   |
| D9   | A two-axis split of an empty root creates an empty visible column                                                                                   | src/split.ts:470 (applyReconfigure)                                 |     1 |     1 | medium   |
| D10  | Wrapping the sole pinned child of an auto-unsplit group can throw after restructuring the tree                                                      | src/split.ts:457 (applyWrap)                                        |     1 |     5 | medium   |
| D11  | Indexed graft drops the saved grid cell while append preserves it                                                                                   | src/snapshot.ts:244 (graft)                                         |     1 |     3 | medium   |
| D12  | Legacy split migration keeps pins in the old parent's index space                                                                                   | src/snapshot.ts:509 (migrateToV5)                                   |     1 |     3 | medium   |
| D13  | A grid split applies the original pane's span to both the wrapper and the inner pane                                                                | src/split.ts:443 (applyWrap)                                        |     1 |     3 | medium   |
| D14  | A saved snapshot shares nested placement objects with the live store                                                                                | src/snapshot.ts:93 (serializeNode)                                  |     1 |     1 | medium   |
| D15  | Strict grid split accepts a fixed cell smaller than the pane floor                                                                                  | src/split-fit.ts:77 (gridShortfall)                                 |     1 |    10 | medium   |
| D16  | The grid split type says tracked grids have no draggable gutters                                                                                    | src/split-types.ts:54 (SplitInput)                                  |     2 |     2 | low      |
| D17  | Unsplit carries a survivor's inner gutter size into the outer slot                                                                                  | src/split.ts:548 (unsplitNode)                                      |     2 |     1 | medium   |
| D18  | A strict linear split can accept a new pane below its requested floor                                                                               | src/split.ts:446 (applyWrap)                                        |     2 |     1 | medium   |
| D19  | Split snapshot migration loses the configured direction when no tree was saved                                                                      | src/snapshot.ts:472 (migrateToV5)                                   |     2 |     2 | medium   |
| D20  | Migrating v4 split trees drops the configured pane gap                                                                                              | src/snapshot.ts:407 (stripConfigFor)                                |     2 |     2 | medium   |
| D21  | Splitting the active tab can display an unrelated tab                                                                                               | src/split.ts:442 (applyWrap)                                        |     2 |     4 | medium   |
| D22  | Strict split rejects panes that would fit when the documented negative gap is set                                                                   | src/split.ts:275 (spacingOf)                                        |     3 |     1 | medium   |
| D23  | Legacy split conversion can hide broken parent-child links before snapshot validation runs                                                          | src/snapshot.ts:509 (migrateToV5)                                   |     3 |     1 | low      |
| D24  | Strict flatten accepts a new pane even when a fixed-size target leaves no room for it                                                               | src/split.ts:305 (assertSplitFits)                                  |     3 |     1 | medium   |
| D25  | Strict split accepts a grid whose capacity is reached, so newly created panes are dropped                                                           | src/split.ts:371 (assertSplitFits)                                  |     4 |     5 | medium   |
| D26  | Dissolving a one-child group that is the active tab can switch the stack to a neighboring tab                                                       | src/split.ts:679 (unsplitNode)                                      |     4 |     2 | medium   |
| D27  | Strict root column split counts the old outer gap inside the new columns, so it can reject panes that would fit                                     | src/split.ts:335 (assertSplitFits)                                  |     4 |     3 | medium   |
| D28  | Strict grid reconfiguration checks a spanning pane's floor as if the pane filled one cell                                                           | src/split-fit.ts:84 (gridShortfall)                                 |     4 |     3 | medium   |
| D29  | Strict strip split can leave the existing pane below the floor supplied for it                                                                      | src/split.ts:141 (strictHints)                                      |     5 |     2 | medium   |
| D30  | Strict strip admission ignores a configured item cap                                                                                                | src/split.ts:409 (assertSplitFits)                                  |     5 |     3 | medium   |
| D31  | A wrapping split can destroy a parent group that carries a destroy lock                                                                             | src/split.ts:448 (splitNode)                                        |     5 |     1 | medium   |
| D32  | Wrapping copies the outer sticky placement onto the inner strip                                                                                     | src/split.ts:544 (applyWrap)                                        |     5 |     2 | medium   |
| D33  | Unsplit can overwrite the survivor's placement after a second collapse                                                                              | src/split.ts:661 (unsplitNode)                                      |     6 |     1 | medium   |
| D34  | Strict column split ignores fixed-size siblings that take up the columns' width                                                                     | src/split.ts:349 (assertSplitFits)                                  |     6 |     1 | medium   |
| D35  | Strict splitInto checks the requested minimum but never applies it to either pane                                                                   | src/split.ts:431 (assertSplitIntoFits)                              |     6 |     1 | medium   |
| D36  | Strict root strip split accepts an existing fixed-size pane below its floor                                                                         | src/split.ts:409 (assertSplitFits)                                  |     6 |     1 | medium   |
| D37  | Wrapping a zoomed pane silently turns off the parent's zoom                                                                                         | src/split.ts:559 (applyWrap)                                        |     6 |     4 | medium   |
| D38  | A strict split can set the original pane's minimum above its existing maximum, leaving contradictory size hints                                     | src/split.ts:507 (splitNode)                                        |     7 |     2 | medium   |
| D39  | Flattening a strict split into a zoomed strip creates a new pane that never gets placed                                                             | src/split.ts:450 (assertSplitFits)                                  |     7 |     5 | medium   |
| D40  | Splitting can automatically dissolve a group out of a grandparent whose arrange lock should prevent it                                              | src/split.ts:506 (splitNode)                                        |     7 |     2 | medium   |
| D41  | Strict two-axis splits with fill disabled can build zero-width columns and still pass the check                                                     | src/split.ts:391 (assertSplitFits)                                  |     7 |     2 | medium   |
| D42  | A both-direction split accepts an empty outer group ID during validation and then throws while wrapping                                             | src/split.ts:113 (validateSplit), src/split.ts:558 (applyWrap)      |     8 |     1 | low      |
| D43  | A split rejected from a move listener has already changed the target's size hints                                                                   | src/split.ts:507 (splitNode)                                        |     8 |     1 | medium   |
| D44  | Strict grid reconfiguration accepts a spanning pane that the grid layout will then discard                                                          | src/split.ts:455 (assertSplitFits)                                  |     9 |     1 | medium   |
| D45  | Strict strip admission approves a pane that the strip's pixel-overflow handling then withholds                                                      | src/split.ts:516 (assertSplitFits)                                  |     9 |     3 | medium   |
| D46  | Strict strip split can draw a shaped pane below its cross-axis floor                                                                                | src/split.ts:516 (assertSplitFits)                                  |     9 |     3 | medium   |
| D47  | A registration listener can interrupt a split after its first mutation, leaving the tree partly changed                                             | src/split.ts:556 (splitNode)                                        |     9 |     2 | medium   |
| D48  | Strict root split budgets retained fixed panes at their uncapped width instead of their capped width                                                | src/split.ts:349 (retainedFloors)                                   |     9 |     1 | medium   |
| D49  | Dissolving a group that holds a zoomed stack tab loses the stack's zoom                                                                             | src/split.ts:678 (selectedSlot)                                     |    10 |     2 | medium   |
| D50  | Strict grid split assumes every tiled pane survives the grid's pixel row cap, so it accepts panes that the cap then drops                           | src/split.ts:448 (assertSplitFits)                                  |    10 |     1 | medium   |
| D51  | Strict root strip split budgets fixed panes at their full size, so it rejects splits that would fit once the strip shrinks those panes              | src/split.ts:349 (retainedFloors)                                   |    10 |     2 | medium   |
| D52  | Unsplit can leave the sole surviving pane on the wrong page                                                                                         | src/split.ts:794 (unsplitNode)                                      |    10 |     3 | medium   |
| D53  | Flatten silently ignores the split config the caller supplies                                                                                       | src/split-types.ts:32 (SplitInput)                                  |    11 |     1 | low      |
| D54  | Switching a capped root strip to a row-capped grid can install an invalid layout                                                                    | src/split.ts:195 (becomeContainer)                                  |    11 |     1 | medium   |
| D55  | Strict grid split's shortfall check rejects panes that would fit the grid's configured track sizes                                                  | src/split-fit.ts:122 (gridShortfall)                                |    12 |     2 | medium   |
| D56  | Strict grid split accepts configured tracks whose total extends beyond the split slot                                                               | src/split.ts:533 (assertSplitFits)                                  |    12 |     2 | medium   |
| D57  | Strict flatten admits a new pane whose height in the parent row falls below its floor                                                               | src/split.ts:567 (assertSplitFits)                                  |    12 |     1 | medium   |
| D58  | Strict scroll-strip split admits panes whose placement extends beyond the available slot                                                            | src/split.ts:417 (stripPlacementShortfall)                          |    13 |     1 | medium   |
| D59  | Strict nested-column reconfiguration ignores the retained panes' actual geometry when checking fit                                                  | src/split.ts:493 (assertSplitFits)                                  |    13 |     1 | medium   |
| D60  | Strict split trial layout omits collapsed panes' extents, so fit is judged on the wrong geometry                                                    | src/split.ts:395 (proposedPane)                                     |    13 |     2 | medium   |
| D61  | A transaction-begin listener can change state after split validation, leaving a partially applied split                                             | src/split.ts:634 (splitNode)                                        |    13 |     1 | medium   |
| D62  | Strict strip split rejects panes that would fit in overlap mode                                                                                     | src/split-fit.ts:70 (rowShortfall)                                  |    14 |     2 | medium   |
| D63  | Wrapping a hint-sized pane builds a group narrower than the strict floor it accepted                                                                | src/split.ts:738 (applyWrap)                                        |    14 |     2 | medium   |
| D64  | Strict two-direction split ignores strip step rounding and rejects layouts that fit                                                                 | src/split-fit.ts:99 (columnsShortfall)                              |    14 |     1 | medium   |
| D65  | Strict strip shortfall counts gaps beside panes collapsed to zero                                                                                   | src/split-fit.ts:72 (rowShortfall)                                  |    14 |     2 | medium   |
| D66  | Strict admission reads stale collapse state when publication is throttled                                                                           | src/split.ts:398 (proposedPane)                                     |    14 |     1 | medium   |
| D67  | Strict strip split rejects a pane whose fixed size has been overridden, because the check budgets the un-overridden size                            | src/split.ts:604 (assertSplitFits)                                  |    15 |     2 | medium   |
| D68  | Strict grid split assumes equal tracks, but collapsed panes make the tracks unequal, so fit is judged on the wrong track sizes                      | src/split.ts:533 (assertSplitFits)                                  |    15 |     2 | medium   |
| D69  | Strict grid rejects a spanning pane that would fit once justification hands out the spare space                                                     | src/split-fit.ts:139 (gridShortfall)                                |    15 |     2 | medium   |
| D70  | Strict splitInto does not account for a target that collapses when its child moves out                                                              | src/split.ts:636 (assertSplitIntoFits)                              |    15 |     1 | medium   |
| D71  | Wrapping a selected pane overwrites a selection that a departure listener made during the wrap                                                      | src/split.ts:803 (selectReplacement)                                |    15 |     1 | medium   |
| D72  | Strict wrap counts a hidden or mounted target as a visible pane when checking fit                                                                   | src/split.ts:462 (assertSplitFits)                                  |    15 |     1 | low      |
| D73  | Strict split admission drops content-sized panes' natural measurements from the trial layout, so fit is judged on the wrong geometry                | src/split.ts:398 (proposedPane)                                     |    16 |     1 | medium   |
| D74  | Unsplit copies the surviving pane's sticky placement from inside the group into an outer slot that was not sticky                                   | src/split.ts:986 (unsplitNode)                                      |    17 |     4 | medium   |
| D75  | Unsplit overwrites a tab selection that a synchronous move listener made during the unsplit                                                         | src/split.ts:993 (unsplitNode)                                      |    17 |     5 | medium   |
| D76  | Strict wrap checks collapse state while the target still belongs to its old parent, so fit is judged on the wrong collapse state                    | src/split.ts:386 (proposedPane), src/split.ts:577 (assertSplitFits) |    17 |     5 | medium   |
| D77  | Strict splitInto accepts floors that fit the old pane but overflow the pane that replaces it                                                        | src/split.ts:677 (assertSplitIntoFits)                              |    17 |     1 | medium   |
| D78  | Strict strip splits accept a slot shorter than the cross-axis padding                                                                               | src/split.ts:450 (strictStripShortfall)                             |    18 |     1 | medium   |
| D79  | Strict split can write a minimum above the hidden target's maximum, leaving contradictory size hints                                                | src/split.ts:567 (assertSplitFits)                                  |    18 |     2 | medium   |
| D80  | A config axis override reverses the requested split direction in wrap and reconfigure modes only, so modes disagree                                 | src/split.ts:152 (stripConfig)                                      |    18 |     1 | low      |
| D81  | Wrapping the only child of an autoUnsplit group dissolves that parent group                                                                         | src/split.ts:296 (moveIntoSplit)                                    |    19 |     2 | medium   |
| D82  | A split wrapper loses the dragged position of the floating pane it wraps                                                                            | src/split.ts:789 (applyWrap)                                        |    19 |     1 | medium   |
| D83  | Unsplitting a pinned group places its children around the group's own pin, which is about to be vacated, so they land in the wrong slots            | src/split.ts:971 (unsplitNode)                                      |    19 |     1 | medium   |
| D84  | Wrapping a turned (rotated) pane applies its rotation twice                                                                                         | src/split.ts:779 (applyWrap)                                        |    20 |     2 | medium   |
| D85  | Strict split rejects requested floors by checking them against max-size ceilings that the requested layout does not apply                           | src/split.ts:577 (assertSplitFits)                                  |    21 |     1 | medium   |
| D86  | Strict flatten checks an existing pane's share against the wrong width                                                                              | src/split.ts:626 (assertSplitFits)                                  |    21 |     1 | medium   |
| D87  | Strict fit uses a turned pane's reserved rectangle as its drawn size, so the fit check measures the wrong extent                                    | src/split-fit.ts:39 (placementShortfall)                            |    21 |     1 | medium   |
| D88  | When strict grid split refuses, the error can name the axis that fits instead of the one that falls short                                           | src/split-fit.ts:130 (gridShortfall)                                |    21 |     1 | low      |
| D89  | A split wrapper loses the effective aspect ratio of a turned pane                                                                                   | src/split-fit.ts:34 (replacementSizingHints)                        |    22 |     4 | medium   |
| D90  | Wrapping the implicitly active stack tab activates its neighbor                                                                                     | src/split.ts:885 (selectedSlot)                                     |    22 |     3 | medium   |
| D91  | A refused wrap can change which tab is selected                                                                                                     | src/split.ts:820 (applyWrap)                                        |    22 |     4 | medium   |
| D92  | The strict wrap recheck ignores config written to the registered wrapper                                                                            | src/split.ts:830 (applyWrap)                                        |    22 |     2 | medium   |
| D93  | Two-axis strict root splits refuse an existing pane that is intentionally collapsed to zero                                                         | src/split.ts:511 (columnsPlacementShortfall)                        |    22 |     2 | medium   |
| D94  | Strict admission checks a floating pane at the size that docking will replace                                                                       | src/split.ts:389 (proposedPane)                                     |    22 |     4 | medium   |
| D95  | Strict two-axis wrap budgets space for a column that will collapse                                                                                  | src/split.ts:496 (columnsPlacementShortfall)                        |    22 |     1 | low      |
| D96  | The documented split count disagrees with the count required for a populated root                                                                   | src/split-types.ts:28 (SplitInput)                                  |    22 |     1 | low      |
| D97  | Wrapping loses the measured footprint of a pane that sizes by content on one axis                                                                   | src/split-fit.ts:22 (replacementSizingHints)                        |    23 |     1 | medium   |
| D98  | A collapsed zoom target blocks a strict split even while the strip is unzoomed                                                                      | src/split.ts:642 (assertSplitFits)                                  |    23 |     1 | medium   |
| D99  | Unsplit restores a floating flag without restoring the floating position                                                                            | src/split.ts:1008 (unsplitNode)                                     |    23 |     3 | medium   |
| D100 | Strict fit checks a quarter-turned pane against the wrong dimensions                                                                                | src/split-fit.ts:76 (placementShortfall)                            |    24 |     1 | medium   |
| D101 | Strict strip split requires a collapsed pane with a nonzero extent to meet its expanded floor                                                       | src/split.ts:434 (stripPlacementShortfall)                          |    24 |     1 | medium   |
| D102 | Split can apply mutations to a wrapper that its show observer has destroyed                                                                         | src/split.ts:830 (applyWrap)                                        |    24 |     1 | medium   |
| D103 | Split drops a zoom selection made during wrapper registration                                                                                       | src/split.ts:839 (applyWrap)                                        |    24 |     1 | medium   |
| D104 | Replacing the active tab loses the selection when the stack uses a registered strategy alias                                                        | src/split.ts:889 (selectedSlot)                                     |    24 |     1 | medium   |
| D105 | Strict grid split rejects a pane whose collapse policy holds its track under its floor                                                              | src/split.ts:547 (gridPlacementShortfall)                           |    24 |     1 | medium   |
| D106 | Unsplit skips the destination strategy's land hook for a sole survivor                                                                              | src/split.ts:1025 (unsplitNode)                                     |    25 |     1 | medium   |
| D107 | Strict split admits a pane that is collapsed below its explicit minimum                                                                             | src/split.ts:442 (stripFloor)                                       |    26 |     3 | medium   |
| D108 | Wrapping a turned pane that has no aspect changes its cross-axis slot                                                                               | src/split-fit.ts:40 (replacementSizingHints)                        |    26 |     4 | medium   |
| D109 | Strict admission gives collapse policies an incomplete view of the new wrapper, so fit is judged on the wrong collapse state                        | src/split.ts:413 (proposedPane)                                     |    26 |     5 | medium   |
| D110 | Wrapping a turned pane can shrink the width that its minimum reserved                                                                               | src/split-fit.ts:39 (replacementSizingHints)                        |    26 |     2 | medium   |
| D111 | A measured replacement wrapper loses its width on the first layout beside a fixed pane                                                              | src/split-fit.ts:38 (replacementSizingHints)                        |    26 |     2 | medium   |
| D112 | Strict reconfiguration treats grid caps the config deletes as still present when projecting the config, so the fit is judged against the wrong grid | src/split.ts:679 (assertSplitFits)                                  |    27 |     1 | low      |
| D113 | Strict flatten can admit a new pane that the full strip then withholds                                                                              | src/split.ts:777 (assertSplitFits)                                  |    27 |     1 | medium   |
| D114 | A destroyed pane passes validation and can still be split into siblings                                                                             | src/split.ts:90 (validateSplit)                                     |    27 |     1 | medium   |
| D115 | Strict strip admission compares a turned pane's drawn floor against its footprint (reserved-rectangle) cap, mixing two different extents            | src/split.ts:377 (checkedFloor)                                     |    28 |     2 | medium   |
| D116 | The seam benchmark measures a drag that cannot resize anything                                                                                      | src/store.bench.ts:34 (build)                                       |    29 |     2 | medium   |
| D117 | Wrapping a turned pane applies its rotation to a shelf slot                                                                                         | src/split-fit.ts:32 (replacementSizingHints)                        |    29 |     2 | medium   |
| D118 | Strict splitInto does not account for the target collapsing when a descendant group unsplits                                                        | src/split.ts:817 (assertSplitIntoFits)                              |    30 |     1 | medium   |
