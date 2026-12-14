# core.split-snapshot: saturation

Repeated blind reviews of the area `core.split-snapshot` (4 files, 1531 lines) at the frozen commit
`47810625ac`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.19. `skulkr scour report core.split-snapshot` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       12 |       12.9 |    0.9 |     6.9% |       – |
| all sources | Chao2     |         8 |       43 |        8.0 |    8.6 |    11.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                          | where                                                          | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Indexed graft leaves a locked subtree attached after throwing                                                   | src/snapshot.ts:244 (graft)                                    |     1 |     3 | medium   |
| D2  | Wrapping a grid pane clears the cell that the replacement group should inherit                                  | src/split.ts:429 (applyWrap)                                   |     1 |     3 | medium   |
| D3  | Unsplit can pin a surviving pane in a different slot from its group                                             | src/split.ts:549 (unsplitNode)                                 |     1 |     5 | medium   |
| D4  | Strict grid split checks a different column count from the grid it creates                                      | src/split.ts:299 (assertSplitFits)                             |     1 |     3 | medium   |
| D5  | Strict root split ignores the retained spacing and existing panes                                               | src/split.ts:285 (assertSplitFits)                             |     1 |     3 | medium   |
| D6  | Strict split checks the requested axis even when config overrides it                                            | src/split.ts:314 (assertSplitFits)                             |     1 |     3 | medium   |
| D7  | Flattening multiple panes reverses their order after a pin                                                      | src/split.ts:378 (applyFlatten)                                |     1 |     3 | medium   |
| D8  | Strict two-axis split accepts columns too narrow for their panes                                                | src/split-fit.ts:61 (columnsShortfall)                         |     1 |     6 | medium   |
| D9  | A two-axis split of an empty root creates an empty visible column                                               | src/split.ts:470 (applyReconfigure)                            |     1 |     1 | medium   |
| D10 | Wrapping the sole pinned child of an auto-unsplit group can throw after restructuring the tree                  | src/split.ts:457 (applyWrap)                                   |     1 |     4 | medium   |
| D11 | Indexed graft drops the saved grid cell while append preserves it                                               | src/snapshot.ts:244 (graft)                                    |     1 |     3 | medium   |
| D12 | Legacy split migration keeps pins in the old parent's index space                                               | src/snapshot.ts:509 (migrateToV5)                              |     1 |     3 | medium   |
| D13 | A grid split applies the original pane's span to both the wrapper and the inner pane                            | src/split.ts:443 (applyWrap)                                   |     1 |     3 | medium   |
| D14 | A saved snapshot shares nested placement objects with the live store                                            | src/snapshot.ts:93 (serializeNode)                             |     1 |     1 | medium   |
| D15 | Strict grid split accepts a fixed cell smaller than the pane floor                                              | src/split-fit.ts:77 (gridShortfall)                            |     1 |     7 | medium   |
| D16 | The grid split type says tracked grids have no draggable gutters                                                | src/split-types.ts:54 (SplitInput)                             |     2 |     2 | low      |
| D17 | Unsplit carries a survivor's inner gutter size into the outer slot                                              | src/split.ts:548 (unsplitNode)                                 |     2 |     1 | medium   |
| D18 | A strict linear split can accept a new pane below its requested floor                                           | src/split.ts:446 (applyWrap)                                   |     2 |     1 | medium   |
| D19 | Split snapshot migration loses the configured direction when no tree was saved                                  | src/snapshot.ts:472 (migrateToV5)                              |     2 |     2 | medium   |
| D20 | Migrating v4 split trees drops the configured pane gap                                                          | src/snapshot.ts:407 (stripConfigFor)                           |     2 |     2 | medium   |
| D21 | Splitting the active tab can display an unrelated tab                                                           | src/split.ts:442 (applyWrap)                                   |     2 |     4 | medium   |
| D22 | Strict split rejects panes that would fit when the documented negative gap is set                               | src/split.ts:275 (spacingOf)                                   |     3 |     1 | medium   |
| D23 | Legacy split conversion can hide broken parent-child links before snapshot validation runs                      | src/snapshot.ts:509 (migrateToV5)                              |     3 |     1 | low      |
| D24 | Strict flatten accepts a new pane even when a fixed-size target leaves no room for it                           | src/split.ts:305 (assertSplitFits)                             |     3 |     1 | medium   |
| D25 | Strict split accepts a grid whose capacity is reached, so newly created panes are dropped                       | src/split.ts:371 (assertSplitFits)                             |     4 |     5 | medium   |
| D26 | Dissolving a one-child group that is the active tab can switch the stack to a neighboring tab                   | src/split.ts:679 (unsplitNode)                                 |     4 |     2 | medium   |
| D27 | Strict root column split counts the old outer gap inside the new columns, so it can reject panes that would fit | src/split.ts:335 (assertSplitFits)                             |     4 |     3 | medium   |
| D28 | Strict grid reconfiguration checks a spanning pane's floor as if the pane filled one cell                       | src/split-fit.ts:84 (gridShortfall)                            |     4 |     3 | medium   |
| D29 | Strict strip split can leave the existing pane below the floor supplied for it                                  | src/split.ts:141 (strictHints)                                 |     5 |     2 | medium   |
| D30 | Strict strip admission ignores a configured item cap                                                            | src/split.ts:409 (assertSplitFits)                             |     5 |     3 | medium   |
| D31 | A wrapping split can destroy a parent group that carries a destroy lock                                         | src/split.ts:448 (splitNode)                                   |     5 |     1 | medium   |
| D32 | Wrapping copies the outer sticky placement onto the inner strip                                                 | src/split.ts:544 (applyWrap)                                   |     5 |     2 | medium   |
| D33 | Unsplit can overwrite the survivor's placement after a second collapse                                          | src/split.ts:661 (unsplitNode)                                 |     6 |     1 | medium   |
| D34 | Strict column split ignores fixed-size siblings that take up the columns' width                                 | src/split.ts:349 (assertSplitFits)                             |     6 |     1 | medium   |
| D35 | Strict splitInto checks the requested minimum but never applies it to either pane                               | src/split.ts:431 (assertSplitIntoFits)                         |     6 |     1 | medium   |
| D36 | Strict root strip split accepts an existing fixed-size pane below its floor                                     | src/split.ts:409 (assertSplitFits)                             |     6 |     1 | medium   |
| D37 | Wrapping a zoomed pane silently turns off the parent's zoom                                                     | src/split.ts:559 (applyWrap)                                   |     6 |     3 | medium   |
| D38 | A strict split can set the original pane's minimum above its existing maximum, leaving contradictory size hints | src/split.ts:507 (splitNode)                                   |     7 |     2 | medium   |
| D39 | Flattening a strict split into a zoomed strip creates a new pane that never gets placed                         | src/split.ts:450 (assertSplitFits)                             |     7 |     2 | medium   |
| D40 | Splitting can automatically dissolve a group out of a grandparent whose arrange lock should prevent it          | src/split.ts:506 (splitNode)                                   |     7 |     2 | medium   |
| D41 | Strict two-axis splits with fill disabled can build zero-width columns and still pass the check                 | src/split.ts:391 (assertSplitFits)                             |     7 |     2 | medium   |
| D42 | A both-direction split accepts an empty outer group ID during validation and then throws while wrapping         | src/split.ts:113 (validateSplit), src/split.ts:558 (applyWrap) |     8 |     1 | low      |
| D43 | A split rejected from a move listener has already changed the target's size hints                               | src/split.ts:507 (splitNode)                                   |     8 |     1 | medium   |
