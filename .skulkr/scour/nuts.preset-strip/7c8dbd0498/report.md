# nuts.preset-strip: saturation

Repeated blind reviews of the area `nuts.preset-strip` (2 files, 1244 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.33. `skulkr ledger report nuts.preset-strip` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $0.25 |    $0.02 |     1.8 |
|   2 | codex  |       12 |   2 |       15 |   4 |  11 |       15.4 |    0.4 |     2.4% | $0.46 |    $0.05 |     1.9 |
|   3 | codex  |        7 |   1 |       16 |   4 |   6 |       16.9 |    0.9 |     4.7% | $0.46 |    $0.07 |     1.6 |
|   4 | codex  |        6 |   5 |       21 |   9 |   6 |       26.1 |    5.1 |    16.0% | $0.27 |    $0.07 |     1.3 |
|   5 | codex  |        9 |   3 |       24 |   9 |   9 |       27.6 |    3.6 |    13.3% | $0.25 |    $0.07 |     1.4 |
|   6 | codex  |        4 |   3 |       26 |  11 |   9 |       31.6 |    5.6 |    17.6% | $0.32 |    $0.08 |     1.6 |
|   7 | codex  |        7 |   4 |       30 |  14 |  10 |       38.4 |    8.4 |    21.7% | $0.39 |    $0.08 |     2.0 |
|   8 | codex  |        6 |   0 |       30 |  12 |  11 |       35.7 |    5.7 |    17.3% | $0.28 |    $0.09 |     1.4 |
|   9 | codex  |        5 |   4 |       34 |  16 |  11 |       44.3 |   10.3 |    23.1% | $0.36 |    $0.09 |     1.9 |
|  10 | codex  |        4 |   3 |       37 |  17 |  13 |       47.0 |   10.0 |    22.7% | $0.37 |    $0.09 |     1.7 |
|  11 | codex  |        5 |   2 |       39 |  16 |  16 |       46.3 |    7.3 |    19.3% | $0.36 |    $0.10 |     1.8 |
|  12 | codex  |        4 |   2 |       41 |  17 |  15 |       49.8 |    8.8 |    19.8% | $0.38 |    $0.10 |     1.8 |
|  13 | codex  |        3 |   0 |       41 |  16 |  15 |       48.9 |    7.9 |    18.0% | $0.42 |    $0.11 |     2.1 |
|  14 | codex  |        7 |   3 |       44 |  17 |  17 |       51.9 |    7.9 |    17.5% | $0.40 |    $0.11 |     2.3 |
|  15 | codex  |        4 |   4 |       48 |  21 |  17 |       60.1 |   12.1 |    21.4% | $0.35 |    $0.11 |     1.7 |
|  16 | codex  |        5 |   1 |       49 |  19 |  20 |       57.5 |    8.5 |    18.1% | $0.37 |    $0.12 |     1.5 |
|  17 | codex  |        5 |   0 |       49 |  18 |  18 |       57.5 |    8.5 |    16.7% | $0.36 |    $0.12 |     1.5 |
|  18 | codex  |        7 |   2 |       51 |  20 |  17 |       62.1 |   11.1 |    17.8% | $0.42 |    $0.13 |     2.1 |
|  19 | codex  |        2 |   2 |       53 |  22 |  17 |       66.5 |   13.5 |    19.5% | $0.41 |    $0.13 |     1.9 |
|  20 | codex  |        3 |   2 |       55 |  23 |  18 |       69.0 |   14.0 |    19.9% | $0.40 |    $0.13 |     1.6 |
|  21 | codex  |        3 |   1 |       56 |  23 |  18 |       70.0 |   14.0 |    19.4% | $0.44 |    $0.14 |     2.0 |
|  22 | codex  |        3 |   1 |       57 |  24 |  17 |       73.2 |   16.2 |    19.9% | $0.44 |    $0.14 |     2.0 |
|  23 | codex  |        3 |   1 |       58 |  24 |  18 |       73.3 |   15.3 |    19.4% | $0.47 |    $0.15 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        7 |        9.4 |    2.4 |    25.4% |       – |
| all sources | Chao2     |        23 |       58 |       23.0 |   15.3 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------|------:|------:|----------|
| D1  | A saved state cannot initialize a container with an arrangement lock                                                                   | src/nuts/preset.ts:218 (presetToStore)            |     1 |     3 | medium   |
| D2  | A hide lock prevents a preset from loading a pane already hidden                                                                       | src/nuts/preset.ts:220 (presetToStore)            |     1 |     3 | medium   |
| D3  | A duplicate ID leaves part of a rejected preset in the destination store                                                               | src/nuts/preset.ts:194 (presetToStore)            |     1 |     3 | medium   |
| D4  | Pinning-disabled preset containers still load with pinned children                                                                     | src/nuts/preset.ts:212 (presetToStore)            |     1 |     2 | medium   |
| D5  | A declared pin can start at a different slot from the child it holds                                                                   | src/nuts/preset.ts:212 (presetToStore)            |     1 |     3 | medium   |
| D6  | Reusing a container ID in its own data children makes the preset builder recurse indefinitely                                          | src/nuts/preset.ts:140 (presetTree)               |     1 |     2 | medium   |
| D7  | A mechanics child under a pane can leave a partially loaded store                                                                      | src/nuts/preset.ts:159 (presetTree)               |     1 |     2 | medium   |
| D8  | A child's partial lock record discards the template's other lock axes                                                                  | src/nuts/preset.ts:46 (withTemplate)              |     1 |     2 | medium   |
| D9  | Styling drops a pane class when the pane ID is __proto__                                                                               | src/nuts/preset.ts:106 (styled)                   |     1 |     1 | low      |
| D10 | Preset properties omit the features exercised by the Emacs and Firefox fixtures                                                        | src/nuts/preset.ts:260 (presetProperties)         |     1 |     3 | low      |
| D11 | Ordinary Firefox tabs can be reordered ahead of the pinned tabs                                                                        | src/nuts/strip-scenarios.ts:59 (firefoxPinned)    |     1 |     3 | medium   |
| D12 | The tmux status line keeps showing the zoom marker after unzooming                                                                     | src/nuts/strip-scenarios.ts:178 (TMUX_ZOOMED_CSS) |     1 |     1 | low      |
| D13 | The property summary counts explicitly unlocked panes as locked                                                                        | src/nuts/preset.ts:315 (presetProperties)         |     1 |     2 | low      |
| D14 | Flat preset scenarios drop the reveal handles that live layouts show                                                                   | src/nuts/preset.ts:238 (presetScenario)           |     2 |     2 | medium   |
| D15 | Loading a preset whose active tab is hidden can fall back to the wrong tab                                                             | src/nuts/preset.ts:220 (presetToStore)            |     2 |     1 | medium   |
| D16 | Clicking a Firefox tab leaves the previously active tab highlighted                                                                    | src/nuts/strip-scenarios.ts:682 (Firefox presets) |     3 |     1 | low      |
| D17 | An invalid initial focus makes the load throw after the supplied store has already been populated, leaving a partial preset behind     | src/nuts/preset.ts:265 (presetToStore)            |     4 |     2 | medium   |
| D18 | Applying a saved pin while loading can erase a grid child's saved cell placement                                                       | src/nuts/preset.ts:259 (presetToStore)            |     4 |     1 | medium   |
| D19 | Preset properties do not report the explicit cell placement that grid presets use                                                      | src/nuts/preset.ts:302 (presetProperties)         |     4 |     1 | low      |
| D20 | The Properties panel reports pins that the loaded preset does not actually have                                                        | src/nuts/preset.ts:353 (presetProperties)         |     4 |     2 | low      |
| D21 | The PresetNode type lets leaf presets carry persisted container state that the loader silently discards                                | src/nuts/preset.ts:27 (PresetNode)                |     4 |     2 | low      |
| D22 | Initial focus can name a pane outside the preset's own tree and the loader focuses it                                                  | src/nuts/preset.ts:265 (presetToStore)            |     5 |     1 | medium   |
| D23 | Initial focus can select a pane that the preset has already hidden                                                                     | src/nuts/preset.ts:265 (presetToStore)            |     5 |     1 | medium   |
| D24 | An implicit pin can take the slot a later sibling explicitly reserved, so that sibling ends up somewhere else                          | src/nuts/preset.ts:259 (presetToStore)            |     5 |     1 | medium   |
| D25 | Two numeric pins that ask for the same slot are silently given different slots instead of being rejected                               | src/nuts/preset.ts:265 (presetToStore)            |     6 |     3 | medium   |
| D26 | Preset properties do not report floating or minimized placement                                                                        | src/nuts/preset.ts:354 (presetProperties)         |     6 |     1 | low      |
| D27 | A registration listener can interrupt loading partway, leaving a partial preset in the supplied store                                  | src/nuts/preset.ts:298 (presetToStore)            |     6 |     5 | medium   |
| D28 | An unset reorder override turns off dragging, but only for wrappers created by a drop                                                  | src/nuts/preset.ts:149 (withReorder)              |     7 |     2 | medium   |
| D29 | Reorder defaults are not applied to containers that come from a mechanics item template                                                | src/nuts/preset.ts:159 (withReorder)              |     7 |     1 | medium   |
| D30 | The property summary counts panes as locked even when the loader throws away their declared locks                                      | src/nuts/preset.ts:420 (presetProperties)         |     7 |     2 | low      |
| D31 | The property summary leaves out strip aspect and rotation hints                                                                        | src/nuts/preset.ts:353 (presetProperties)         |     7 |     1 | low      |
| D32 | A data child's explicitly undefined reorder setting overrides and cancels the preset's reorder default when merged with the template   | src/nuts/preset.ts:60 (withTemplate)              |     9 |     2 | medium   |
| D33 | The drop wrapper created for a data child does not get the preset's reorder defaults                                                   | src/nuts/preset.ts:164 (withReorder)              |     9 |     4 | medium   |
| D34 | The property summary leaves out the top-layer placement that GIMP's utility windows use                                                | src/nuts/preset.ts:381 (presetProperties)         |     9 |     3 | low      |
| D35 | The PresetNode type lets a leaf pane carry container settings                                                                          | src/nuts/preset.ts:15 (PresetNode)                |     9 |     2 | low      |
| D36 | Initial focus can select a pane that the preset's layout withholds (hidden)                                                            | src/nuts/preset.ts:274 (presetToStore)            |    10 |     5 | medium   |
| D37 | The property summary counts explicit placement opt-outs (e.g. false values) as active placement features                               | src/nuts/preset.ts:442 (presetProperties)         |    10 |     1 | low      |
| D38 | The property summary leaves out icon (minimized) placement used by the desktop corpus                                                  | src/nuts/preset.ts:382 (PLACEMENT_KEYS)           |    10 |     2 | low      |
| D39 | The property summary lists auto-pruning and auto-unsplitting as features of root containers, which do not have them                    | src/nuts/preset.ts:458 (presetProperties)         |    11 |     2 | low      |
| D40 | When a grid child with a cell placement also has a numeric pin, the loader sends the reorder notification before the pin is applied    | src/nuts/preset.ts:334 (presetToStore)            |    11 |     2 | medium   |
| D41 | Reorder defaults are not applied to containers declared by content (data) children                                                     | src/nuts/preset.ts:161 (withReorder)              |    12 |     2 | medium   |
| D42 | A registration listener can redirect a preset pin into an existing container during load                                               | src/nuts/preset.ts:325 (presetToStore)            |    12 |     1 | medium   |
| D43 | A preset whose root carries a placement passes the tree validator and gets a property summary, even though the preset cannot be loaded | src/nuts/preset.ts:182 (presetTree)               |    14 |     1 | low      |
| D44 | A child's partial lock override clears other lock axes it inherits from a boolean lock template                                        | src/nuts/preset.ts:62 (withTemplate)              |    14 |     1 | medium   |
| D45 | The strategy property row reports the declared active tab, not the one loading put in its place                                        | src/nuts/preset.ts:426 (presetProperties)         |    14 |     1 | low      |
| D46 | A preset can place initial focus inside a withheld strip pane                                                                          | src/nuts/preset.ts:390 (assertPresetInitialFocus) |    15 |     4 | medium   |
| D47 | A flow-rendered stack rejects initial focus on a visible sibling                                                                       | src/nuts/preset.ts:390 (assertPresetInitialFocus) |    15 |     4 | medium   |
| D48 | Properties omit the active tab written by fallback when the preset starts with the default tab                                         | src/nuts/preset.ts:569 (presetProperties)         |    15 |     3 | low      |
| D49 | Numeric pin conflicts are rejected by the store loader but silently resolved by the declarative preset                                 | src/nuts/preset.ts:332 (presetPinnedOrder)        |    15 |     4 | medium   |
| D50 | Reorder defaults stop at the first level of split-drop wrappers, so wrappers nested deeper do not get them                             | src/nuts/preset.ts:179 (withReorder)              |    16 |     1 | low      |
| D51 | Initial focus treats a collapsed stack child as zoomed                                                                                 | src/nuts/preset.ts:357 (initialPresetStack)       |    18 |     1 | medium   |
| D52 | Declarative focus validation predicts a pin that the arrange lock suppresses                                                           | src/nuts/preset.ts:347 (initialPresetStack)       |    18 |     1 | medium   |
| D53 | Preset loading can give initial focus to a grid pane that is never drawn                                                               | src/nuts/preset.ts:300 (presetToStore)            |    19 |     5 | medium   |
| D54 | Properties merges distinct fractional config values into a single displayed value                                                      | src/nuts/preset.ts:496 (formatValue)              |    19 |     1 | low      |
| D55 | Stack properties report an activeId the loaded store never wrote                                                                       | src/nuts/preset.ts:492 (loadedConfig)             |    20 |     2 | low      |
| D56 | Preset mechanics accepts placement on a root that the loader rejects                                                                   | src/nuts/preset.ts:128 (Preset)                   |    20 |     3 | low      |
| D57 | A destroyed pane still passes the preset loader's live-record check                                                                    | src/nuts/preset.ts:320 (presetToStore)            |    21 |     1 | medium   |
| D58 | A hidden container still produces a populated preset scenario                                                                          | src/nuts/preset.ts:374 (presetScenario)           |    22 |     1 | low      |
| D59 | A replacement container can inherit saved state from the installation it replaced                                                      | src/nuts/preset.ts:331 (presetToStore)            |    23 |     1 | low      |
