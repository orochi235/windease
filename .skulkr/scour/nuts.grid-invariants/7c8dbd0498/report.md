# nuts.grid-invariants: saturation

Repeated blind reviews of the area `nuts.grid-invariants` (3 files, 1331 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (12.3%). The next defect should cost about $0.42. `skulkr scour report nuts.grid-invariants` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.24 |    $0.03 |     1.3 |
|   2 | codex  |        7 |   2 |        9 |   4 |   5 |        9.8 |    0.8 |     8.2% | $0.48 |    $0.08 |     2.0 |
|   3 | codex  |        6 |   0 |        9 |   2 |   3 |        9.4 |    0.4 |     4.0% | $0.54 |    $0.14 |     2.2 |
|   4 | codex  |        1 |   1 |       10 |   3 |   3 |       11.1 |    1.1 |     8.6% | $0.24 |    $0.15 |     1.2 |
|   5 | codex  |        1 |   0 |       10 |   2 |   4 |       10.4 |    0.4 |     4.5% | $0.23 |    $0.17 |     1.0 |
|   6 | codex  |        3 |   2 |       12 |   4 |   3 |       14.2 |    2.2 |    12.3% | $0.28 |    $0.17 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        3.7 |    0.7 |    20.0% |       – |
| all sources | Chao2     |         6 |       12 |        6.0 |    2.2 |    12.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                               | where                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | The Windows 8 preset squeezes additional columns into the screen                                     | src/nuts/grid-scenarios.ts:712 (win8-start-screen preset)     |     1 |     3 | medium   |
| D2  | The fragmented Android preset supplies the wrong widget to drag                                      | src/nuts/grid-scenarios.ts:845 (android-fragmented preset)    |     1 |     3 | medium   |
| D3  | Explicit null strategy state is replaced with initial state                                          | src/nuts/invariants.ts:25 (runScenario)                       |     1 |     3 | medium   |
| D4  | The full Android icon page accepts reorders that leave every icon in place                           | src/nuts/grid-scenarios.ts:830 (android-full-by-count preset) |     1 |     2 | medium   |
| D5  | A Grafana resize can push the bottom of the dashboard past its frame                                 | src/nuts/grid-scenarios.ts:750 (grafana-node-exporter preset) |     1 |     1 | medium   |
| D6  | Serializing the grid pathology corpus removes the inputs it is meant to test                         | src/nuts/grid-scenarios.ts:1084 (PATHOLOGICAL)                |     1 |     1 | low      |
| D7  | A signed seed can generate values below the requested lower bound                                    | src/nuts/invariants.ts:95 (prng)                              |     1 |     3 | low      |
| D8  | A partially filled Pixel workspace changes its row sizes when an app is dropped into it              | src/nuts/grid-scenarios.ts:155 (pixelHome)                    |     2 |     2 | medium   |
| D9  | Flattening the grid scenarios gives nested containers the root viewport instead of their own         | src/nuts/grid-scenarios.ts:1051 (presetGridScenarios)         |     2 |     2 | medium   |
| D10 | runScenario accepts state that the target strategy cannot read, without validating it                | src/nuts/invariants.ts:26 (runScenario)                       |     4 |     3 | medium   |
| D11 | runScenario drops typed affordance metadata from the layout result it returns                        | src/nuts/invariants.ts:22 (runScenario)                       |     6 |     1 | low      |
| D12 | Flat strip scenarios run through runScenario lose the controls that reveal hidden (overflowed) panes | src/nuts/invariants.ts:31 (runScenario)                       |     6 |     1 | low      |
