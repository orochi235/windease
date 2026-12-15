# nuts.preset-strip: saturation

Repeated blind reviews of the area `nuts.preset-strip` (2 files, 1244 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report nuts.preset-strip` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $0.25 |    $0.02 |     1.8 |
|   2 | codex  |       12 |   2 |       15 |   4 |  11 |       15.4 |    0.4 |     2.4% | $0.46 |    $0.05 |     1.9 |
|   3 | codex  |        7 |   1 |       16 |   4 |   6 |       16.9 |    0.9 |     4.7% | $0.46 |    $0.07 |     1.6 |
|   4 | codex  |        6 |   5 |       21 |   9 |   6 |       26.1 |    5.1 |    15.6% | $0.27 |    $0.07 |     1.3 |
|   5 | codex  |        9 |   3 |       24 |   9 |   7 |       28.6 |    4.6 |    13.2% | $0.25 |    $0.07 |     1.4 |
|   6 | codex  |        4 |   3 |       27 |  12 |   7 |       35.6 |    8.6 |    18.4% | $0.32 |    $0.07 |     1.6 |
|   7 | codex  |        7 |   4 |       31 |  14 |   8 |       41.5 |   10.5 |    19.6% | $0.39 |    $0.08 |     2.0 |
|   8 | codex  |        6 |   0 |       31 |  12 |   8 |       38.9 |    7.9 |    15.3% | $0.28 |    $0.09 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         8 |       31 |        8.0 |    7.9 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                             | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------|------:|------:|----------|
| D1  | A saved state cannot initialize a container with an arrangement lock                                                               | src/nuts/preset.ts:218 (presetToStore)            |     1 |     3 | medium   |
| D2  | A hide lock prevents a preset from loading a pane already hidden                                                                   | src/nuts/preset.ts:220 (presetToStore)            |     1 |     3 | medium   |
| D3  | A duplicate ID leaves part of a rejected preset in the destination store                                                           | src/nuts/preset.ts:194 (presetToStore)            |     1 |     3 | medium   |
| D4  | Pinning-disabled preset containers still load with pinned children                                                                 | src/nuts/preset.ts:212 (presetToStore)            |     1 |     2 | medium   |
| D5  | A declared pin can start at a different slot from the child it holds                                                               | src/nuts/preset.ts:212 (presetToStore)            |     1 |     5 | medium   |
| D6  | Reusing a container ID in its own data children makes the preset builder recurse indefinitely                                      | src/nuts/preset.ts:140 (presetTree)               |     1 |     2 | medium   |
| D7  | A mechanics child under a pane can leave a partially loaded store                                                                  | src/nuts/preset.ts:159 (presetTree)               |     1 |     2 | medium   |
| D8  | A child's partial lock record discards the template's other lock axes                                                              | src/nuts/preset.ts:46 (withTemplate)              |     1 |     5 | medium   |
| D9  | Styling drops a pane class when the pane ID is __proto__                                                                           | src/nuts/preset.ts:106 (styled)                   |     1 |     1 | low      |
| D10 | Preset properties omit the features exercised by the Emacs and Firefox fixtures                                                    | src/nuts/preset.ts:260 (presetProperties)         |     1 |     3 | low      |
| D11 | Ordinary Firefox tabs can be reordered ahead of the pinned tabs                                                                    | src/nuts/strip-scenarios.ts:59 (firefoxPinned)    |     1 |     3 | medium   |
| D12 | The tmux status line keeps showing the zoom marker after unzooming                                                                 | src/nuts/strip-scenarios.ts:178 (TMUX_ZOOMED_CSS) |     1 |     1 | low      |
| D13 | The property summary counts explicitly unlocked panes as locked                                                                    | src/nuts/preset.ts:315 (presetProperties)         |     1 |     3 | low      |
| D14 | Flat preset scenarios drop the reveal handles that live layouts show                                                               | src/nuts/preset.ts:238 (presetScenario)           |     2 |     2 | medium   |
| D15 | Loading a preset whose active tab is hidden can fall back to the wrong tab                                                         | src/nuts/preset.ts:220 (presetToStore)            |     2 |     1 | medium   |
| D16 | Clicking a Firefox tab leaves the previously active tab highlighted                                                                | src/nuts/strip-scenarios.ts:682 (Firefox presets) |     3 |     1 | low      |
| D17 | An invalid initial focus makes the load throw after the supplied store has already been populated, leaving a partial preset behind | src/nuts/preset.ts:265 (presetToStore)            |     4 |     2 | medium   |
| D18 | Applying a saved pin while loading can erase a grid child's saved cell placement                                                   | src/nuts/preset.ts:259 (presetToStore)            |     4 |     1 | medium   |
| D19 | Preset properties do not report the explicit cell placement that grid presets use                                                  | src/nuts/preset.ts:302 (presetProperties)         |     4 |     1 | low      |
| D20 | The Properties panel reports pins that the loaded preset does not actually have                                                    | src/nuts/preset.ts:353 (presetProperties)         |     4 |     2 | low      |
| D21 | The PresetNode type lets leaf presets carry persisted container state that the loader silently discards                            | src/nuts/preset.ts:27 (PresetNode)                |     4 |     4 | low      |
| D22 | Initial focus can name a pane outside the preset's own tree and the loader focuses it                                              | src/nuts/preset.ts:265 (presetToStore)            |     5 |     1 | medium   |
| D23 | Initial focus can select a pane that the preset has already hidden                                                                 | src/nuts/preset.ts:265 (presetToStore)            |     5 |     3 | medium   |
| D24 | An implicit pin can take the slot a later sibling explicitly reserved, so that sibling ends up somewhere else                      | src/nuts/preset.ts:259 (presetToStore)            |     5 |     1 | medium   |
| D25 | Two numeric pins that ask for the same slot are silently given different slots instead of being rejected                           | src/nuts/preset.ts:265 (presetToStore)            |     6 |     3 | medium   |
| D26 | Preset properties do not report floating or minimized placement                                                                    | src/nuts/preset.ts:354 (presetProperties)         |     6 |     1 | low      |
| D27 | A registration listener can interrupt loading partway, leaving a partial preset in the supplied store                              | src/nuts/preset.ts:298 (presetToStore)            |     6 |     1 | medium   |
| D28 | An unset reorder override turns off dragging, but only for wrappers created by a drop                                              | src/nuts/preset.ts:149 (withReorder)              |     7 |     2 | medium   |
| D29 | Reorder defaults are not applied to containers that come from a mechanics item template                                            | src/nuts/preset.ts:159 (withReorder)              |     7 |     1 | medium   |
| D30 | The property summary counts panes as locked even when the loader throws away their declared locks                                  | src/nuts/preset.ts:420 (presetProperties)         |     7 |     2 | low      |
| D31 | The property summary leaves out strip aspect and rotation hints                                                                    | src/nuts/preset.ts:353 (presetProperties)         |     7 |     1 | low      |
