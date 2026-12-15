# stories.tear-workspace: saturation

Repeated blind reviews of the area `stories.tear-workspace` (4 files, 1976 lines) at the frozen commit
`3a19b3123e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D27 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report stories.tear-workspace` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.27 |    $0.04 |     1.4 |
|   2 | codex  |        8 |   2 |        9 |   3 |   6 |        9.4 |    0.4 |     4.0% | $0.50 |    $0.09 |     2.1 |
|   3 | codex  |        8 |   2 |       11 |   5 |   0 |       17.7 |    6.7 |    17.4% | $0.49 |    $0.11 |     1.6 |
|   4 | codex  |        6 |   6 |       17 |  11 |   0 |       58.3 |   41.3 |    35.6% | $0.35 |    $0.09 |     1.9 |
|   5 | codex  |        5 |   2 |       19 |  10 |   3 |       32.3 |   13.3 |    25.6% | $0.41 |    $0.11 |     2.3 |
|   6 | codex  |        6 |   3 |       22 |  12 |   2 |       52.0 |   30.0 |    28.1% | $0.40 |    $0.11 |     2.0 |
|   7 | codex  |        4 |   1 |       23 |  12 |   2 |       53.9 |   30.9 |    25.8% | $0.40 |    $0.12 |     2.0 |
|   8 | codex  |        6 |   3 |       26 |  12 |   5 |       38.6 |   12.6 |    20.2% | $0.41 |    $0.12 |     2.2 |
|   9 | codex  |        5 |   5 |       31 |  17 |   5 |       56.7 |   25.7 |    27.3% | $0.42 |    $0.12 |     2.0 |
|  10 | codex  |        4 |   1 |       32 |  15 |   8 |       44.7 |   12.7 |    21.6% | $0.48 |    $0.13 |     2.1 |
|  11 | codex  |        2 |   1 |       33 |  16 |   7 |       49.6 |   16.6 |    23.0% | $0.43 |    $0.14 |     2.2 |
|  12 | codex  |        2 |   0 |       33 |  16 |   6 |       52.6 |   19.6 |    22.7% | $0.43 |    $0.15 |     1.9 |
|  13 | codex  |        4 |   3 |       36 |  19 |   6 |       63.8 |   27.8 |    25.8% | $0.55 |    $0.15 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       18.4 |    8.4 |    38.4% |       – |
| all sources | Chao2     |        13 |       36 |       13.0 |   27.8 |    25.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                          | where                                                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Changing tear size leaves the original tear configuration active                                                                | src/react/stories/TearOut.stories.tsx:222 (TearOut)                                                |     1 |     3 | medium   |
| D2  | Bounce retains every completed timeout handle                                                                                   | src/react/stories/Throttling.stories.tsx:209 (BounceDemo)                                          |     1 |     3 | low      |
| D3  | Send to main moves the previously focused panel after focus changes within one root                                             | src/react/stories/Workspace.stories.tsx:160 (FocusedRoot)                                          |     1 |     3 | medium   |
| D4  | Truth vs. Published misses truth-only changes                                                                                   | src/react/stories/Throttling.stories.tsx:539 (TvpDemo)                                             |     1 |     3 | medium   |
| D5  | Bounce initially reports an already open gate during a fresh dwell                                                              | src/react/stories/Throttling.stories.tsx:175 (BounceDemo)                                          |     1 |     1 | low      |
| D6  | Keyboard users cannot switch away from the selected tear-out tab                                                                | src/react/stories/TearOut.stories.tsx:147 (PanelStack)                                             |     1 |     3 | medium   |
| D7  | The tear-out caption promises the cursor position even when the panel must be clamped                                           | src/react/stories/TearOut.stories.tsx:238 (TearOut)                                                |     1 |     3 | low      |
| D8  | Bounce reports a reset as published even when the reset never lands                                                             | src/react/stories/Throttling.stories.tsx:145 (BounceDemo)                                          |     2 |     1 | medium   |
| D9  | The drawer motif paints its handle in the same fill as the drawer body, so the handle cannot be seen                            | src/react/stories/board-art.ts:97 (MOTIFS.drawer)                                                  |     2 |     1 | low      |
| D10 | Bounce replay suppresses a transition even when dwell is set to zero                                                            | src/react/stories/Throttling.stories.tsx:204 (BounceDemo)                                          |     3 |     1 | low      |
| D11 | Cooper barrel bands are drawn past the edge of the barrel silhouette                                                            | src/react/stories/board-art.ts:423 (MOTIFS.barrel)                                                 |     3 |     1 | low      |
| D12 | Tear-out tabs have no accessible relationship (e.g. aria-controls/tabpanel) to the content they display                         | src/react/stories/TearOut.stories.tsx:116 (Tab)                                                    |     4 |     5 | low      |
| D13 | Bounce keeps an unbounded transition history that grows without limit                                                           | src/react/stories/Throttling.stories.tsx:145 (BounceDemo)                                          |     4 |     4 | low      |
| D14 | Changing flood controls leaves the old store running its reveal schedule                                                        | src/react/stories/Throttling.stories.tsx:416 (ColdStartFlood)                                      |     4 |     2 | low      |
| D15 | Workspace toggles announce a state opposite to their action labels                                                              | src/react/stories/Workspace.stories.tsx:116 (Toggle)                                               |     4 |     2 | low      |
| D16 | Worktree removal buttons share accessible names, so assistive tech cannot tell them apart                                       | src/react/stories/Workspace.stories.tsx:299 (WorktreeColumn)                                       |     4 |     1 | low      |
| D17 | A longer noun inside an "of" phrase overrides the card's primary noun when picking a motif                                      | src/react/stories/board-art.ts:720 (motifFor)                                                      |     4 |     4 | low      |
| D18 | Adding worktrees makes the Remove controls in neighboring rows overlap each other                                               | src/react/stories/Workspace.stories.tsx:372 (WorktreeRow)                                          |     5 |     2 | low      |
| D19 | Reset can leave panels already published by the previous run showing in the next cold-start run                                 | src/react/stories/Throttling.stories.tsx:371 (FloodDemo reset)                                     |     5 |     2 | medium   |
| D20 | On replay, Bounce describes the wrong number of transitions                                                                     | src/react/stories/Throttling.stories.tsx:211 (BounceDemo)                                          |     6 |     1 | low      |
| D21 | Card nouns in plural form don't match their motif and lose their assigned artwork                                               | src/react/stories/board-art.ts:722 (motifFor)                                                      |     6 |     1 | low      |
| D22 | The Unbroken Ring card isn't matched to its motif and falls back to generic artwork                                             | src/react/stories/board-art.ts:722 (motifFor)                                                      |     6 |     1 | low      |
| D23 | Unmounting/leaving the flood story does not stop the old store, which keeps publishing waves                                    | src/react/stories/Throttling.stories.tsx:347 (FloodDemo)                                           |     7 |     2 | low      |
| D24 | Bounce story leaves its store's publisher timers running after the store is abandoned                                           | src/react/stories/Throttling.stories.tsx:284 (Bounce)                                              |     8 |     1 | low      |
| D25 | Truth vs. Published story leaves its store's publisher timers running after the store is abandoned                              | src/react/stories/Throttling.stories.tsx:581 (TruthVsPublished)                                    |     8 |     1 | low      |
| D26 | Spirit Level and Rolling Pin motifs are drawn floating above the ground line                                                    | src/react/stories/board-art.ts:131 (MOTIFS.level), src/react/stories/board-art.ts:176 (MOTIFS.pin) |     8 |     1 | low      |
| D27 | Inactive tear-out tabs all point aria-controls at the active tab's panel, so assistive tech links each tab to the wrong content | src/react/stories/TearOut.stories.tsx:148 (PanelStack)                                             |     9 |     5 | low      |
| D28 | Bounce charges the whole pending episode's duration to the final transition instead of to each transition                       | src/react/stories/Throttling.stories.tsx:114 (resolveRows)                                         |     9 |     1 | low      |
| D29 | Bounce displays a getPending call that requires a node ID, so the code it shows is not valid usage                              | src/react/stories/Throttling.stories.tsx:237 (BounceDemo)                                          |     9 |     2 | low      |
| D30 | Even the largest flood batch size leaves one panel over for a second wave, so the story never shows a single-wave flood         | src/react/stories/Throttling.stories.tsx:454 (ColdStartFlood.argTypes)                             |     9 |     3 | low      |
| D31 | The Dish Rack motif's artwork stops above the ground line instead of resting on it                                              | src/react/stories/board-art.ts:31 (MOTIFS.rack)                                                    |     9 |     1 | low      |
| D32 | ASizedRootLeftAlone leaves an invisible Dock node in the store                                                                  | src/react/stories/Workspace.stories.tsx:249 (ASizedRootLeftAlone)                                  |    10 |     1 | low      |
| D33 | During a tab reorder, the tab marked as selected can differ from the panel body being shown                                     | src/react/stories/TearOut.stories.tsx:146 (PanelStack)                                             |    11 |     1 | low      |
| D34 | Sequential keyboard focus skips the selected tab's body                                                                         | src/react/stories/TearOut.stories.tsx:152 (PanelStack)                                             |    13 |     1 | low      |
| D35 | A drop outside the worktree row can move a panel into a clipped column                                                          | src/react/stories/Workspace.stories.tsx:308 (WorktreeColumn)                                       |    13 |     1 | medium   |
| D36 | The scroll motif is drawn floating above the advertised ground line                                                             | src/react/stories/board-art.ts:252 (MOTIFS.scroll)                                                 |    13 |     1 | low      |
