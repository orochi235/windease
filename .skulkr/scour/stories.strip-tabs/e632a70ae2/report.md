# stories.strip-tabs: saturation

Repeated blind reviews of the area `stories.strip-tabs` (4 files, 1506 lines) at the frozen commit
`e632a70ae2`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.13. `skulkr scour report stories.strip-tabs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.33 |    $0.04 |     2.1 |
|   2 | codex  |        9 |   2 |       10 |   4 |   6 |       10.7 |    0.7 |     6.3% | $0.53 |    $0.09 |     2.1 |
|   3 | codex  |        7 |   1 |       11 |   5 |   0 |       17.7 |    6.7 |    17.4% | $0.51 |    $0.12 |     2.0 |
|   4 | codex  |        7 |   4 |       15 |   9 |   0 |       42.0 |   27.0 |    30.8% | $0.39 |    $0.12 |     2.3 |
|   5 | codex  |        7 |   3 |       18 |  10 |   2 |       38.0 |   20.0 |    28.4% | $0.36 |    $0.12 |     1.5 |
|   6 | codex  |        6 |   1 |       19 |   9 |   2 |       35.9 |   16.9 |    22.3% | $0.39 |    $0.13 |     2.0 |
|   7 | codex  |        8 |   6 |       25 |  15 |   2 |       73.2 |   48.2 |    33.4% | $0.40 |    $0.12 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        6 |          – |      – |        – |       – |
| all sources | Chao2     |         7 |       25 |        7.0 |   48.2 |    33.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                            | where                                                                                                       | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The strategy map crops panes that the live preset can scroll to                                                   | src/react/stories/StrategyMap.tsx:126 (StrategyMap)                                                         |     1 |     3 | medium   |
| D2  | The map paints pane outlines in insertion order instead of window stacking order                                  | src/react/stories/StrategyMap.tsx:132 (StrategyMap)                                                         |     1 |     1 | low      |
| D3  | The close-Home demonstration relies on the browser focusing a clicked button                                      | src/react/stories/SuccessorPolicy.stories.tsx:159 (SendingFocusHome)                                        |     1 |     1 | low      |
| D4  | The Shares story promises proportions even when pane floors change them                                           | src/react/stories/Strip.stories.tsx:188 (Shares)                                                            |     1 |     3 | low      |
| D5  | The Steps readout counts the remainder as a fractional cell                                                       | src/react/stories/Strip.stories.tsx:350 (stepChrome)                                                        |     1 |     3 | low      |
| D6  | Hidden tabs can be selected and acted on while another pane is showing                                            | src/react/stories/TabStack.stories.tsx:74 (TabStrip)                                                        |     1 |     3 | medium   |
| D7  | Adding tabs can create controls clipped outside the stack                                                         | src/react/stories/TabStack.stories.tsx:411 (BandTabs)                                                       |     1 |     3 | medium   |
| D8  | Tabs and Side has no arrow-key navigation in either tab layout                                                    | src/react/stories/TabStack.stories.tsx:395 (BandTabs)                                                       |     1 |     3 | medium   |
| D9  | Tabs give keyboard users no usable link from a tab to the panel it controls                                       | src/react/stories/TabStack.stories.tsx:98 (TabStrip), src/react/stories/TabStack.stories.tsx:399 (BandTabs) |     2 |     1 | low      |
| D10 | The custom successor policy nominates Home as the focus successor even when Home is hidden                        | src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)                                            |     2 |     1 | low      |
| D11 | The focus-successor boards draw the focus indicator on a different element from the one that actually holds focus | src/react/stories/SuccessorPolicy.stories.tsx:79 (Pane)                                                     |     3 |     1 | low      |
| D12 | The Properties map lays out responsive trees at their preset dimensions rather than the live ones                 | src/react/stories/StrategyMap.tsx:89 (StrategyMap)                                                          |     4 |     3 | medium   |
| D13 | In Firefox the overflow map clips its strategy label                                                              | src/react/stories/StrategyMap.tsx:117 (StrategyMap)                                                         |     4 |     1 | low      |
| D14 | Stack on Drop tells users to drag a tab that has no drag handle                                                   | src/react/stories/TabStack.stories.tsx:193 (StackOnDrop)                                                    |     4 |     2 | low      |
| D15 | Stacked tabs respond to arrow keys on the axis perpendicular to the order the tabs are laid out in                | src/react/stories/TabStack.stories.tsx:419 (BandTabs)                                                       |     4 |     3 | medium   |
| D16 | The Zoom story has no tab strip to show or operate in stack mode                                                  | src/react/stories/Strip.stories.tsx:477 (Zoom)                                                              |     5 |     1 | low      |
| D17 | Changing the fallback radio does not update the stack's successor policy, which stays on its original setting     | src/react/stories/TabStack.stories.tsx:321 (ShowAndFallback)                                                |     5 |     1 | medium   |
| D18 | Left- and right-docked stacked title bars are too narrow to contain their own labels                              | src/react/stories/TabStack.stories.tsx:437 (BandTabs)                                                       |     5 |     2 | medium   |
| D19 | Hiding a pane moves focus without consulting the focus successor policy                                           | src/react/stories/SuccessorPolicy.stories.tsx:88 (Pane)                                                     |     6 |     1 | low      |
| D20 | The Firefox preset map scrolls pinned tabs away with the rest when the live tab bar keeps them fixed in place     | src/react/stories/StrategyMap.tsx:69 (mapTree)                                                              |     7 |     1 | low      |
| D21 | The map clips the outer half of pane outlines drawn at its edges                                                  | src/react/stories/StrategyMap.tsx:98 (StrategyMap)                                                          |     7 |     1 | low      |
| D22 | Zoom's stack tab buttons are not linked to any tab panel                                                          | src/react/stories/Strip.stories.tsx:465 (ZoomStackTabs)                                                     |     7 |     1 | low      |
| D23 | Zoom's tabs handle navigation keys even when a modifier is held, so they override browser and OS shortcuts        | src/react/stories/Strip.stories.tsx:445 (ZoomStackTabs)                                                     |     7 |     1 | low      |
| D24 | The Stack on Drop instructions never say where to drop a tab to tear it out of the stack                          | src/react/stories/TabStack.stories.tsx:193 (StackOnDrop)                                                    |     7 |     1 | low      |
| D25 | Adding tabs to a top- or bottom-docked stack can grow the tab band over the selected pane's content and hide it   | src/react/stories/TabStack.stories.tsx:478 (TabsAndSide)                                                    |     7 |     1 | low      |
