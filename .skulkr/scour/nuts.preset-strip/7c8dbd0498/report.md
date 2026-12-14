# nuts.preset-strip: saturation

Repeated blind reviews of the area `nuts.preset-strip` (2 files, 1244 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.71). The next defect should cost about $0.73. `skulkr scour report nuts.preset-strip` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $0.25 |    $0.02 |     1.8 |
|   2 | codex  |       12 |   2 |       15 |   4 |  11 |       15.4 |    0.4 |     2.4% | $0.46 |    $0.05 |     1.9 |
|   3 | codex  |        7 |   1 |       16 |   4 |   6 |       16.9 |    0.9 |     4.7% | $0.46 |    $0.07 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       16 |       16.9 |    0.9 |     4.7% |       – |
| all sources | Chao2     |         3 |       16 |        3.0 |    0.9 |     4.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                        | where                                             | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------|---------------------------------------------------|------:|------:|----------|
| D1  | A saved state cannot initialize a container with an arrangement lock                          | src/nuts/preset.ts:218 (presetToStore)            |     1 |     3 | medium   |
| D2  | A hide lock prevents a preset from loading a pane already hidden                              | src/nuts/preset.ts:220 (presetToStore)            |     1 |     3 | medium   |
| D3  | A duplicate ID leaves part of a rejected preset in the destination store                      | src/nuts/preset.ts:194 (presetToStore)            |     1 |     3 | medium   |
| D4  | Pinning-disabled preset containers still load with pinned children                            | src/nuts/preset.ts:212 (presetToStore)            |     1 |     2 | medium   |
| D5  | A declared pin can start at a different slot from the child it holds                          | src/nuts/preset.ts:212 (presetToStore)            |     1 |     3 | medium   |
| D6  | Reusing a container ID in its own data children makes the preset builder recurse indefinitely | src/nuts/preset.ts:140 (presetTree)               |     1 |     2 | medium   |
| D7  | A mechanics child under a pane can leave a partially loaded store                             | src/nuts/preset.ts:159 (presetTree)               |     1 |     2 | medium   |
| D8  | A child's partial lock record discards the template's other lock axes                         | src/nuts/preset.ts:46 (withTemplate)              |     1 |     2 | medium   |
| D9  | Styling drops a pane class when the pane ID is __proto__                                      | src/nuts/preset.ts:106 (styled)                   |     1 |     1 | low      |
| D10 | Preset properties omit the features exercised by the Emacs and Firefox fixtures               | src/nuts/preset.ts:260 (presetProperties)         |     1 |     3 | low      |
| D11 | Ordinary Firefox tabs can be reordered ahead of the pinned tabs                               | src/nuts/strip-scenarios.ts:59 (firefoxPinned)    |     1 |     3 | medium   |
| D12 | The tmux status line keeps showing the zoom marker after unzooming                            | src/nuts/strip-scenarios.ts:178 (TMUX_ZOOMED_CSS) |     1 |     1 | low      |
| D13 | The property summary counts explicitly unlocked panes as locked                               | src/nuts/preset.ts:315 (presetProperties)         |     1 |     2 | low      |
| D14 | Flat preset scenarios drop the reveal handles that live layouts show                          | src/nuts/preset.ts:238 (presetScenario)           |     2 |     2 | medium   |
| D15 | Loading a preset whose active tab is hidden can fall back to the wrong tab                    | src/nuts/preset.ts:220 (presetToStore)            |     2 |     1 | medium   |
| D16 | Clicking a Firefox tab leaves the previously active tab highlighted                           | src/nuts/strip-scenarios.ts:682 (Firefox presets) |     3 |     1 | low      |
