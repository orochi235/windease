# nuts.tree-scenarios: saturation

Repeated blind reviews of the area `nuts.tree-scenarios` (9 files, 1081 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.35. `skulkr scour report nuts.tree-scenarios` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       20 |   5 |       20 |  20 |   0 |          – |      – |        – | $0.39 |    $0.02 |     2.6 |
|   2 | codex  |       13 |   1 |       23 |  12 |  11 |       26.3 |    3.3 |    12.5% | $0.34 |    $0.03 |     2.1 |
|   3 | codex  |       15 |   3 |       27 |  12 |   8 |       33.0 |    6.0 |    14.7% | $0.36 |    $0.04 |     2.4 |
|   4 | codex  |       19 |   2 |       29 |   9 |   7 |       33.3 |    4.3 |     8.6% | $0.36 |    $0.05 |     2.1 |
|   5 | codex  |       13 |   0 |       30 |  10 |   5 |       38.0 |    8.0 |     9.6% | $0.33 |    $0.06 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         8 |       32 |        5.0 |    2.4 |     4.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                                                                                                            | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Generated suffixes can duplicate an existing node ID                                                       | src/nuts/tree-scenarios.ts:104 (idMint)                                                                                                                          |     1 |     5 | medium   |
| D2  | layoutTree initializes strategies with children that cannot participate in layout                          | src/nuts/tree-scenarios.ts:72 (layoutTree)                                                                                                                       |     1 |     4 | medium   |
| D3  | i3 shares disappear when the parent uses the default layout                                                | src/nuts/tree-scenarios.ts:148 (fromI3Layout)                                                                                                                    |     1 |     5 | medium   |
| D4  | layoutTree lays out descendants of a hidden root                                                           | src/nuts/tree-scenarios.ts:67 (layoutTree)                                                                                                                       |     1 |     4 | medium   |
| D5  | Golden Layout's per-item minimum size is discarded                                                         | src/nuts/tree-scenarios.ts:350 (fromGoldenLayout)                                                                                                                |     1 |     4 | medium   |
| D6  | Golden Layout's configured default minima do not constrain split slots                                     | src/nuts/tree-scenarios.ts:351 (fromGoldenLayout)                                                                                                                |     1 |     4 | medium   |
| D7  | A single-component Golden Layout import has no layout root                                                 | src/nuts/tree-scenarios.ts:364 (fromGoldenLayout)                                                                                                                |     – |     0 | medium   |
| D8  | Golden Layout and Dockview edge drops create stacks whose tabs cannot be dragged out in the preset host    | src/nuts/tree-scenarios.ts:405 (fromGoldenLayout), src/nuts/tree-scenarios.ts:627 (fromDockview)                                                                 |     – |     0 | medium   |
| D9  | Dockview panel IDs can collide with generated container IDs                                                | src/nuts/tree-scenarios.ts:599 (fromDockview)                                                                                                                    |     1 |     5 | medium   |
| D10 | Dockview's saved active group is discarded on import                                                       | src/nuts/tree-scenarios.ts:638 (fromDockview)                                                                                                                    |     1 |     4 | medium   |
| D11 | Distinct Emacs windows can receive the same ID                                                             | src/nuts/tree-scenarios.ts:767 (emacsFrame)                                                                                                                      |     1 |     5 | medium   |
| D12 | An Emacs side's configured width can disappear when an earlier slot is added                               | src/nuts/tree-scenarios.ts:764 (emacsFrame)                                                                                                                      |     1 |     5 | medium   |
| D13 | The trading desk fails to restore several saved docked sizes at its original resolution                    | src/nuts/tree-scenarios.ts:933 (TRADING_DESK_PRESET), src/nuts/tree-scenarios.ts:950 (TRADING_DESK_PRESET), src/nuts/tree-scenarios.ts:970 (TRADING_DESK_PRESET) |     1 |     3 | medium   |
| D14 | Deleting the last Emacs side window leaves its frame space reserved                                        | src/nuts/tree-scenarios.ts:768 (emacsFrame)                                                                                                                      |     2 |     1 | medium   |
| D15 | Empty Dockview groups keep their saved slot after the last tab moves out                                   | src/nuts/tree-scenarios.ts:603 (fromDockview), src/nuts/tree-scenarios.ts:627 (fromDockview)                                                                     |     2 |     3 | medium   |
| D16 | A Golden Layout percentage loses its saved size beside a flex item                                         | src/nuts/tree-scenarios.ts:319 (goldenShare), src/nuts/tree-scenarios.ts:408 (fromGoldenLayout)                                                                  |     1 |     1 | medium   |
| D17 | Dockview loses the title of a panel whose ID is __proto__                                                  | src/nuts/tree-scenarios.ts:584 (fromDockview)                                                                                                                    |     1 |     2 | low      |
| D18 | layoutTree treats inherited object properties as registered strategies                                     | src/nuts/tree-scenarios.ts:70 (layoutTree)                                                                                                                       |     1 |     3 | low      |
| D19 | Golden Layout flex weights are discarded on import                                                         | src/nuts/tree-scenarios.ts:319 (goldenShare)                                                                                                                     |     1 |     4 | medium   |
| D20 | A turned container lays out its descendants at the size of its reserved footprint                          | src/nuts/tree-scenarios.ts:90 (layoutTree)                                                                                                                       |     3 |     1 | medium   |
| D21 | Emacs side fractions change even when they fit in the frame                                                | src/nuts/tree-scenarios.ts:791 (emacsFrame)                                                                                                                      |     5 |     1 | medium   |
| D22 | Tree layout strips sizing and placement data from the items it passes to strategy initialization           | src/nuts/tree-scenarios/layout-tree.ts:65 (layoutTree)                                                                                                           |     1 |     5 | medium   |
| D23 | Tree layout runs a layout strategy for containers that use native flow and should not get one              | src/nuts/tree-scenarios/layout-tree.ts:59 (layoutTree)                                                                                                           |     1 |     1 | medium   |
| D24 | Emacs side windows lose their requested frame fractions when both sides are wide                           | src/nuts/tree-scenarios/presets/emacs.ts:69 (emacsFrame)                                                                                                         |     1 |     2 | medium   |
| D25 | i3 floating containers are accepted on import and laid out as tiled panes                                  | src/nuts/tree-scenarios/presets/i3.ts:42 (fromI3Layout)                                                                                                          |     1 |     2 | medium   |
| D26 | Tree layout can pair the old strategy with the new strategy's options when the strategy changes            | src/nuts/tree-scenarios/layout-tree.ts:57 (layoutTree)                                                                                                           |     1 |     2 | medium   |
| D27 | An i3 workspace with no children is imported as a panel instead of a container                             | src/nuts/tree-scenarios/presets/i3.ts:44 (fromI3Layout)                                                                                                          |     2 |     2 | medium   |
| D28 | Dockview split sizes lose their saved proportions when a sibling omits its size                            | src/nuts/tree-scenarios/presets/dockview.ts:54 (fromDockview)                                                                                                    |     3 |     1 | medium   |
| D29 | A native Golden Layout v1 config, which has no root field, cannot be walked on import                      | src/nuts/tree-scenarios/presets/golden-layout.ts:123 (fromGoldenLayout)                                                                                          |     3 |     1 | medium   |
| D30 | Emacs import creates two side windows for a single slot                                                    | src/nuts/tree-scenarios/presets/emacs.ts:56 (emacsFrame)                                                                                                         |     3 |     1 | low      |
| D31 | Emacs wrapper container IDs can reuse IDs already present in the main window tree                          | src/nuts/tree-scenarios/presets/emacs.ts:68 (emacsFrame)                                                                                                         |     4 |     1 | medium   |
| D32 | Golden Layout import accepts a stack with nested non-component content and silently erases its descendants | src/nuts/tree-scenarios/presets/golden-layout.ts:87 (fromGoldenLayout)                                                                                           |     4 |     1 | low      |
