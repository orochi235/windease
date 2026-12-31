# core.part1_5: saturation

Repeated blind reviews of the area `core.part1_5` (5 files, 1106 lines) at the frozen commit
`cc4dab68fc`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.85). The next defect should cost about $0.37. `skulkr ledger report core.part1_5` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        0 |   0 |   0 |          – |      – |        – | $0.31 |        – |     1.9 |
|   2 | codex  |        1 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.30 |        – |     1.6 |
|   3 | codex  |        1 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.34 |        – |     2.1 |
|   4 | codex  |        2 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.37 |    $1.31 |     2.2 |
|   5 | codex  |        1 |   1 |        2 |   2 |   0 |        2.8 |    0.8 |    66.7% | $0.29 |    $0.80 |     1.7 |
|   6 | codex  |        2 |   1 |        3 |   3 |   0 |        5.5 |    2.5 |    83.3% | $0.37 |    $0.66 |     2.0 |
|   7 | codex  |        1 |   1 |        4 |   4 |   0 |        9.1 |    5.1 |    90.0% | $0.34 |    $0.58 |     1.8 |
|   8 | codex  |        3 |   2 |        7 |   7 |   0 |       25.4 |   18.4 |    95.5% | $0.33 |    $0.38 |     1.8 |
|   9 | codex  |        2 |   0 |        7 |   5 |   2 |       12.6 |    5.6 |    50.5% | $0.30 |    $0.42 |     1.6 |
|  10 | codex  |        1 |   0 |        7 |   4 |   3 |        9.4 |    2.4 |    34.3% | $0.35 |    $0.47 |     1.5 |
|  11 | codex  |        2 |   1 |        8 |   5 |   2 |       13.7 |    5.7 |    38.6% | $0.31 |    $0.45 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        67 |       23 |       65.0 |   42.0 |    38.8% |       – |
| all sources | Chao2     |        67 |       23 |       11.0 |   42.0 |    38.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | Rect documentation promises a depth field can be omitted when the type requires it                                                                    | src/layout-types.ts:14 (Rect)                           |     – |     0 | low      |
| D2  | Preview results discard the strategy's declared affordance metadata type                                                                              | src/layout-types.ts:630 (LayoutStrategy.getDropPreview) |     – |     0 | low      |
| D3  | The placement contract says a strip gutter clears the fixed size it writes                                                                            | src/layout-types.ts:87 (LayoutItem.placement)           |     – |     0 | low      |
| D4  | The LayoutNode type hides sizing hints that its adapter returns, so strategies cannot see them                                                        | src/layout-types.ts:135 (LayoutNode)                    |     – |     0 | low      |
| D5  | The LayoutNode contract sends strategy authors to the wrong input shape                                                                               | src/layout-types.ts:127 (LayoutNode)                    |     – |     0 | low      |
| D6  | Transit machine subscribers see idle state while a cross-parent move is between parents                                                               | src/machines/transit.ts:16 (createTransitMachine)       |     – |     0 | medium   |
| D7  | Split preview inputs can request a cell that the host then discards                                                                                   | src/layout-types.ts:331 (LayoutPreview)                 |     – |     0 | low      |
| D8  | A fast drop preview cannot lay out handles for hidden children                                                                                        | src/layout-types.ts:671 (LayoutStrategy.getDropPreview) |     – |     0 | low      |
| D9  | A stateful strategy can receive undefined where its type promises state                                                                               | src/layout-types.ts:524 (LayoutStrategy)                |     – |     0 | medium   |
| D10 | LayoutStrategy.reduce drops the strategy's declared affordance metadata type                                                                          | src/layout-types.ts:591 (LayoutStrategy.reduce)         |     – |     0 | low      |
| D11 | LayoutItem.natural documentation describes valid direct measurements as unavailable                                                                   | src/layout-types.ts:86 (LayoutItem.natural)             |     – |     0 | low      |
| D12 | Split previews accept insertion fields that the split path then discards                                                                              | src/layout-types.ts:343 (LayoutPreview)                 |     – |     0 | low      |
| D13 | Strategy documentation promises a container flag that the LayoutItem input type does not have                                                         | src/layout-types.ts:68 (LayoutItem)                     |     – |     0 | low      |
| D14 | The documented transit state graph leaves out the transition that every reparent goes through                                                         | src/machines/transit.ts:16 (createTransitMachine)       |     – |     0 | low      |
| D15 | Overflow documentation gives conflicting units for the right and bottom                                                                               | src/layout-types.ts:370 (Overflow)                      |     – |     0 | low      |
| D16 | A strategy can declare required state with no initializer, so it receives undefined state and crashes at its first layout                             | src/layout-types.ts:538 (LayoutStrategy)                |     8 |     2 | medium   |
| D17 | Layout hooks are typed to receive an options record, but the public node config can pass a scalar                                                     | src/layout-types.ts:554 (LayoutStrategy.layout)         |     – |     0 | low      |
| D18 | StrategyRegistryEntry accepts a seed whose result cannot initialize the strategy it is registered with                                                | src/layout-types.ts:222 (StrategyRegistryEntry)         |     1 |     5 | medium   |
| D19 | A seeded strategy can require an acceptance argument (in canAccept) that its callers may omit                                                         | src/layout-types.ts:874 (LayoutStrategyHooks.canAccept) |     4 |     2 | medium   |
| D20 | Strategy typing accepts departure handlers that cannot handle every child ID                                                                          | src/layout-types.ts:845 (LayoutStrategyHooks.depart)    |     5 |     1 | medium   |
| D21 | The affordance contract tells custom strategies to include panes whose positions merely shift                                                         | src/layout-types.ts:348 (Affordance.affects)            |     6 |     1 | low      |
| D22 | Hosted split previews never supply the documented split descriptor to strategies                                                                      | src/layout-types.ts:754 (LayoutStrategyHooks.layout)    |     7 |     1 | low      |
| D23 | The departure hook promises calls for children whose departure the host skips                                                                         | src/layout-types.ts:845 (LayoutStrategyHooks.depart)    |     8 |     3 | low      |
| D24 | The placement contract describes proportional seam edits as pixel writes                                                                              | src/layout-types.ts:132 (LayoutItem.placement)          |     8 |     1 | low      |
| D25 | A typed strategy can erase an unseeded command hook's state requirement before registration, so the hook can be registered without the state it needs | src/layout-types.ts:811 (LayoutStrategyHooks.command)   |    11 |     1 | medium   |
