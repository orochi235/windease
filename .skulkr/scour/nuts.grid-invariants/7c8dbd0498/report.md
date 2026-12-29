# nuts.grid-invariants: saturation

Repeated blind reviews of the area `nuts.grid-invariants` (3 files, 1331 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: the next defect would cost about $0.51, over the limit of $0.42 (4× the $0.10 going rate). The next defect should cost about $0.51. `skulkr ledger report nuts.grid-invariants` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.24 |    $0.03 |     1.3 |
|   2 | codex  |        7 |   2 |        9 |   4 |   5 |        9.8 |    0.8 |     8.2% | $0.48 |    $0.08 |     2.0 |
|   3 | codex  |        6 |   0 |        9 |   2 |   3 |        9.4 |    0.4 |     4.0% | $0.54 |    $0.14 |     2.2 |
|   4 | codex  |        1 |   1 |        9 |   2 |   3 |        9.5 |    0.5 |     5.0% | $0.24 |    $0.17 |     1.2 |
|   5 | codex  |        1 |   0 |        9 |   2 |   3 |        9.5 |    0.5 |     5.7% | $0.23 |    $0.19 |     1.0 |
|   6 | codex  |        3 |   2 |       11 |   4 |   3 |       13.2 |    2.2 |    14.0% | $0.28 |    $0.18 |     1.5 |
|   7 | codex  |        2 |   1 |       11 |   4 |   3 |       13.3 |    2.3 |    14.5% | $0.19 |    $0.20 |     0.9 |
|   8 | codex  |        2 |   1 |       12 |   5 |   3 |       15.6 |    3.6 |    18.6% | $0.25 |    $0.20 |     1.2 |
|   9 | codex  |        2 |   1 |       13 |   6 |   3 |       18.3 |    5.3 |    22.2% | $0.27 |    $0.21 |     1.0 |
|  10 | codex  |        2 |   1 |       14 |   7 |   3 |       21.4 |    7.4 |    25.6% | $0.24 |    $0.21 |     1.1 |
|  11 | codex  |        2 |   1 |       15 |   8 |   3 |       24.7 |    9.7 |    28.6% | $0.25 |    $0.21 |     1.2 |
|  12 | codex  |        1 |   0 |       15 |   8 |   3 |       24.8 |    9.8 |    28.8% | $0.23 |    $0.23 |     0.9 |
|  13 | codex  |        1 |   0 |       15 |   8 |   3 |       24.8 |    9.8 |    29.0% | $0.27 |    $0.25 |     1.2 |
|  14 | codex  |        1 |   0 |       15 |   8 |   3 |       24.9 |    9.9 |    29.1% | $0.22 |    $0.26 |     0.8 |
|  15 | codex  |        2 |   0 |       15 |   8 |   3 |       25.0 |   10.0 |    29.2% | $0.27 |    $0.28 |     1.2 |
|  16 | codex  |        1 |   0 |       15 |   8 |   3 |       25.0 |   10.0 |    29.3% | $0.26 |    $0.30 |     1.1 |
|  17 | codex  |        1 |   0 |       15 |   8 |   3 |       25.0 |   10.0 |    29.4% | $0.25 |    $0.31 |     1.0 |
|  18 | codex  |        4 |   4 |       19 |  12 |   3 |       41.7 |   22.7 |    38.9% | $0.38 |    $0.27 |     1.6 |
|  19 | codex  |        3 |   0 |       19 |   8 |   7 |       23.3 |    4.3 |    21.4% | $0.33 |    $0.28 |     1.5 |
|  20 | codex  |        4 |   1 |       20 |   9 |   4 |       29.6 |    9.6 |    22.6% | $0.39 |    $0.29 |     1.7 |
|  21 | codex  |        5 |   1 |       21 |  10 |   3 |       36.9 |   15.9 |    22.6% | $0.41 |    $0.30 |     1.8 |
|  22 | codex  |        4 |   1 |       22 |  11 |   3 |       41.3 |   19.3 |    22.8% | $0.37 |    $0.30 |     1.9 |
|  23 | codex  |        3 |   0 |       22 |  11 |   3 |       41.3 |   19.3 |    21.5% | $0.34 |    $0.31 |     1.9 |
|  24 | codex  |        3 |   3 |       25 |  14 |   3 |       56.3 |   31.3 |    25.9% | $0.40 |    $0.29 |     2.1 |
|  25 | codex  |        2 |   1 |       26 |  14 |   4 |       49.5 |   23.5 |    24.9% | $0.44 |    $0.30 |     1.9 |
|  26 | codex  |        2 |   0 |       26 |  13 |   4 |       46.3 |   20.3 |    22.3% | $0.40 |    $0.31 |     2.2 |
|  27 | codex  |        3 |   0 |       26 |  12 |   4 |       43.3 |   17.3 |    19.5% | $0.48 |    $0.33 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        4 |        4.0 |    0.0 |     6.0% |       – |
| all sources | Chao2     |        27 |       26 |       27.0 |   17.3 |    19.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | The Windows 8 preset squeezes additional columns into the screen                                                                       | src/nuts/grid-scenarios.ts:712 (win8-start-screen preset)     |     1 |     3 | medium   |
| D2  | The fragmented Android preset supplies the wrong widget to drag                                                                        | src/nuts/grid-scenarios.ts:845 (android-fragmented preset)    |     1 |     3 | medium   |
| D3  | Explicit null strategy state is replaced with initial state                                                                            | src/nuts/invariants.ts:25 (runScenario)                       |     1 |     3 | medium   |
| D4  | The full Android icon page accepts reorders that leave every icon in place                                                             | src/nuts/grid-scenarios.ts:830 (android-full-by-count preset) |     1 |     2 | medium   |
| D5  | A Grafana resize can push the bottom of the dashboard past its frame                                                                   | src/nuts/grid-scenarios.ts:750 (grafana-node-exporter preset) |     1 |     1 | medium   |
| D6  | Serializing the grid pathology corpus removes the inputs it is meant to test                                                           | src/nuts/grid-scenarios.ts:1084 (PATHOLOGICAL)                |     1 |     1 | low      |
| D7  | A signed seed can generate values below the requested lower bound                                                                      | src/nuts/invariants.ts:95 (prng)                              |     1 |     3 | low      |
| D8  | A partially filled Pixel workspace changes its row sizes when an app is dropped into it                                                | src/nuts/grid-scenarios.ts:155 (pixelHome)                    |     2 |     2 | medium   |
| D9  | Flattening the grid scenarios gives nested containers the root viewport instead of their own                                           | src/nuts/grid-scenarios.ts:1051 (presetGridScenarios)         |     2 |     2 | medium   |
| D10 | runScenario accepts state that the target strategy cannot read, without validating it                                                  | src/nuts/invariants.ts:26 (runScenario)                       |     4 |    14 | medium   |
| D11 | runScenario drops typed affordance metadata from the layout result it returns                                                          | src/nuts/invariants.ts:22 (runScenario)                       |     6 |     1 | low      |
| D12 | Flat strip scenarios run through runScenario lose the controls that reveal hidden (overflowed) panes                                   | src/nuts/invariants.ts:31 (runScenario)                       |     6 |     1 | low      |
| D13 | Overlap reports can label two different overlapping pairs with the same identifying string                                             | src/nuts/invariants.ts:72 (overlaps)                          |     7 |     2 | low      |
| D14 | When a strategy requires state but has no initializer, runScenario calls it with undefined state.                                      | src/nuts/invariants.ts:35 (runScenario)                       |     8 |     1 | medium   |
| D15 | runScenario widens a strategy's placement IDs to arbitrary strings, losing the strategy's typed IDs in the result it returns           | src/nuts/invariants.ts:33 (runScenario)                       |     9 |     1 | low      |
| D16 | malformedRects overlooks invalid dimensions in a turned placement                                                                      | src/nuts/invariants.ts:52 (malformedRects)                    |    10 |     1 | low      |
| D17 | runScenario discards the pointer and preview carried by an existing layout input, so the strategy never receives them                  | src/nuts/invariants.ts:39 (runScenario)                       |    11 |     1 | low      |
| D18 | Strip overflow can withhold the requested initial focus                                                                                | src/nuts/preset-initial.ts:216 (initialPresetStrip)           |    18 |     6 | medium   |
| D19 | Initial focus can land on a child withheld by grid capacity                                                                            | src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)     |    18 |     5 | medium   |
| D20 | Collapse preflight reads a stack's config before its hidden-tab fallback                                                               | src/nuts/preset-initial.ts:179 (createCollapseCheck)          |    18 |     6 | medium   |
| D21 | Initial-focus preflight assumes the name "stack" always selects the built-in strategy                                                  | src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)     |    18 |     4 | medium   |
| D22 | Declarative focus preflight gives collapse policies state that the arrange lock prevents                                               | src/nuts/preset-initial.ts:186 (createCollapseCheck)          |    20 |     1 | low      |
| D23 | Stack fallback collapse checks lose earlier sibling hides                                                                              | src/nuts/preset-initial.ts:148 (initialPresetStack)           |    21 |     1 | low      |
| D24 | Adding initial focus to an already mounted preset validates it against the preset's original tab selection rather than the current one | src/nuts/preset-initial.ts:245 (assertPresetInitialFocus)     |    22 |     1 | medium   |
| D25 | The initial-focus trial runs strategies missing from the React provider                                                                | src/nuts/preset-initial.ts:279 (noteLayouts)                  |    24 |     3 | medium   |
| D26 | The declared trial omits the initial state a new Zone receives at construction                                                         | src/nuts/preset-initial.ts:42 (createPresetNode)              |    24 |     4 | medium   |
| D27 | A registration listener can change the selected tab after the initial-focus check                                                      | src/nuts/preset-initial.ts:376 (assertPresetInitialFocus)     |    24 |     1 | medium   |
| D28 | Initial focus can raise its pane out of the preset viewport                                                                            | src/nuts/preset-initial.ts:377 (assertPresetInitialFocus)     |    25 |     2 | medium   |
