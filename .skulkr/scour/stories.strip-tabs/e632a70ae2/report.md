# stories.strip-tabs: saturation

Repeated blind reviews of the area `stories.strip-tabs` (4 files, 1506 lines) at the frozen commit
`e632a70ae2`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.4%). The next defect should cost about $0.34. `skulkr scour report stories.strip-tabs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.33 |    $0.04 |     2.1 |
|   2 | codex  |        9 |   2 |       10 |   4 |   6 |       10.7 |    0.7 |     6.3% | $0.53 |    $0.09 |     2.1 |
|   3 | codex  |        7 |   1 |       11 |   5 |   0 |       17.7 |    6.7 |    17.4% | $0.51 |    $0.12 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       11 |       17.7 |    6.7 |    17.4% |       – |
| all sources | Chao2     |         3 |       11 |        3.0 |    6.7 |    17.4% |       – |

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
