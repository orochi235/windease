# core.part1_4: saturation

Repeated blind reviews of the area `core.part1_4` (5 files, 1012 lines) at the frozen commit
`75d6a1fa72`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.87). The next defect should cost about $0.36. `skulkr ledger report core.part1_4` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.30 |    $0.10 |     1.7 |
|   2 | codex  |        2 |   2 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.30 |    $0.12 |     1.9 |
|   3 | codex  |        3 |   2 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $0.37 |    $0.14 |     1.9 |
|   4 | codex  |        5 |   2 |        9 |   5 |   4 |       11.3 |    2.3 |    25.1% | $0.35 |    $0.15 |     1.9 |
|   5 | codex  |        3 |   0 |        9 |   5 |   1 |       13.0 |    4.0 |    28.4% | $0.33 |    $0.18 |     1.8 |
|   6 | codex  |        3 |   1 |       10 |   5 |   2 |       15.2 |    5.2 |    22.7% | $0.28 |    $0.19 |     1.3 |
|   7 | codex  |        1 |   0 |       10 |   5 |   2 |       15.4 |    5.4 |    22.1% | $0.32 |    $0.23 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        45 |       26 |       57.3 |   31.3 |    32.3% |       – |
| all sources | Chao2     |        45 |       26 |        7.0 |   31.3 |    32.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                   | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | Rect documentation promises a depth field can be omitted when the type requires it                                        | src/layout-types.ts:14 (Rect)                           |     – |     0 | low      |
| D2  | Preview results discard the strategy's declared affordance metadata type                                                  | src/layout-types.ts:630 (LayoutStrategy.getDropPreview) |     – |     0 | low      |
| D3  | The placement contract says a strip gutter clears the fixed size it writes                                                | src/layout-types.ts:87 (LayoutItem.placement)           |     – |     0 | low      |
| D4  | The LayoutNode type hides sizing hints that its adapter returns, so strategies cannot see them                            | src/layout-types.ts:135 (LayoutNode)                    |     – |     0 | low      |
| D5  | The LayoutNode contract sends strategy authors to the wrong input shape                                                   | src/layout-types.ts:127 (LayoutNode)                    |     – |     0 | low      |
| D6  | Transit machine subscribers see idle state while a cross-parent move is between parents                                   | src/machines/transit.ts:16 (createTransitMachine)       |     – |     0 | medium   |
| D7  | Split preview inputs can request a cell that the host then discards                                                       | src/layout-types.ts:331 (LayoutPreview)                 |     – |     0 | low      |
| D8  | A fast drop preview cannot lay out handles for hidden children                                                            | src/layout-types.ts:671 (LayoutStrategy.getDropPreview) |     – |     0 | low      |
| D9  | A stateful strategy can receive undefined where its type promises state                                                   | src/layout-types.ts:524 (LayoutStrategy)                |     – |     0 | medium   |
| D10 | LayoutStrategy.reduce drops the strategy's declared affordance metadata type                                              | src/layout-types.ts:591 (LayoutStrategy.reduce)         |     – |     0 | low      |
| D11 | LayoutItem.natural documentation describes valid direct measurements as unavailable                                       | src/layout-types.ts:86 (LayoutItem.natural)             |     – |     0 | low      |
| D12 | Split previews accept insertion fields that the split path then discards                                                  | src/layout-types.ts:343 (LayoutPreview)                 |     – |     0 | low      |
| D13 | Strategy documentation promises a container flag that the LayoutItem input type does not have                             | src/layout-types.ts:68 (LayoutItem)                     |     – |     0 | low      |
| D14 | The documented transit state graph leaves out the transition that every reparent goes through                             | src/machines/transit.ts:16 (createTransitMachine)       |     – |     0 | low      |
| D15 | Overflow documentation gives conflicting units for the right and bottom                                                   | src/layout-types.ts:370 (Overflow)                      |     – |     0 | low      |
| D16 | A strategy can declare required state with no initializer, so it receives undefined state and crashes at its first layout | src/layout-types.ts:538 (LayoutStrategy)                |     – |     0 | medium   |
| D17 | Layout hooks are typed to receive an options record, but the public node config can pass a scalar                         | src/layout-types.ts:554 (LayoutStrategy.layout)         |     – |     0 | low      |
| D18 | The strategy registry rejects the documented strip registration                                                           | src/layout-types.ts:177 (StrategyRegistry)              |     1 |     1 | medium   |
| D19 | The preview contract tells custom strategies to insert a pane the host has already inserted                               | src/layout-types.ts:677 (LayoutStrategyHooks.layout)    |     1 |     4 | medium   |
| D20 | The placement cell type accepts a drop-only flow instruction that reserves a cell when stored                             | src/layout-types.ts:88 (LayoutPlacement.cell)           |     1 |     4 | medium   |
| D21 | The cell type lets one drop request both flow insertion and cell reservation, which contradict each other                 | src/layout-types.ts:72 (LayoutCell)                     |     2 |     2 | low      |
| D22 | A strategy can declare narrower hook input IDs than the host actually passes                                              | src/layout-types.ts:761 (LayoutStrategyHooks.depart)    |     2 |     1 | low      |
| D23 | The insert-preview contract omits the required item splice for direct strip calls                                         | src/layout-types.ts:372 (LayoutPreview)                 |     3 |     2 | low      |
| D24 | Affordance.childId incorrectly promises a single-child size write                                                         | src/layout-types.ts:291 (Affordance)                    |     3 |     3 | low      |
| D25 | Registering a strategy can bypass its required initial state                                                              | src/layout-types.ts:177 (StrategyRegistry)              |     4 |     1 | medium   |
| D26 | The float placement hook accepts a screen point where it needs a layout point                                             | src/layout-types.ts:852 (FloatHook.place)               |     4 |     1 | low      |
| D27 | The destroy-lock helper accepts a store whose reads describe different trees                                              | src/lock.ts:73 (destroyBlockedBy)                       |     6 |     1 | medium   |
