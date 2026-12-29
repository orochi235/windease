# stories.tear-workspace: saturation

Repeated blind reviews of the area `stories.tear-workspace` (7 files, 1976 lines) at the frozen commit
`3a19b3123e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: D67 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.52. `skulkr ledger report stories.tear-workspace` rewrites this file from the ledger.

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
|  14 | codex  |        5 |   5 |       41 |  24 |   6 |       85.6 |   44.6 |    30.8% | $0.48 |    $0.15 |     2.4 |
|  15 | codex  |        3 |   2 |       43 |  26 |   6 |       95.6 |   52.6 |    32.7% | $0.56 |    $0.15 |     4.3 |
|  16 | codex  |        4 |   2 |       45 |  26 |   8 |       84.6 |   39.6 |    30.8% | $0.48 |    $0.16 |     5.0 |
|  17 | codex  |        5 |   2 |       47 |  28 |   6 |      108.5 |   61.5 |    32.1% | $0.54 |    $0.16 |     2.8 |
|  18 | codex  |        4 |   3 |       50 |  30 |   7 |      110.7 |   60.7 |    32.8% | $0.44 |    $0.16 |     1.9 |
|  19 | codex  |        5 |   2 |       52 |  29 |  10 |       91.8 |   39.8 |    29.7% | $0.51 |    $0.16 |     2.6 |
|  20 | codex  |        5 |   3 |       55 |  30 |  12 |       90.6 |   35.6 |    29.1% | $0.69 |    $0.17 |     3.9 |
|  21 | codex  |        5 |   0 |       55 |  26 |  15 |       76.5 |   21.5 |    23.6% | $0.53 |    $0.18 |     2.6 |
|  22 | codex  |        5 |   2 |       57 |  27 |  15 |       80.2 |   23.2 |    23.5% | $0.52 |    $0.18 |     2.6 |
|  23 | codex  |        2 |   0 |       57 |  27 |  15 |       80.2 |   23.2 |    23.2% | $0.51 |    $0.19 |     2.3 |
|  24 | codex  |        4 |   4 |       61 |  31 |  15 |       91.7 |   30.7 |    25.9% | $0.46 |    $0.18 |     1.9 |
|  25 | codex  |        4 |   1 |       62 |  29 |  18 |       84.4 |   22.4 |    23.2% | $0.49 |    $0.19 |     2.1 |
|  26 | codex  |        6 |   3 |       65 |  32 |  15 |       97.8 |   32.8 |    24.7% | $0.64 |    $0.19 |     3.2 |
|  27 | codex  |        5 |   1 |       66 |  32 |  16 |       96.8 |   30.8 |    23.7% | $0.47 |    $0.19 |     2.0 |
|  28 | codex  |        3 |   0 |       66 |  31 |  17 |       93.3 |   27.3 |    22.4% | $0.44 |    $0.20 |     1.8 |
|  29 | codex  |        4 |   4 |       70 |  35 |  17 |      104.8 |   34.8 |    24.7% | $0.60 |    $0.20 |     2.8 |
|  30 | codex  |        5 |   3 |       73 |  36 |  19 |      106.0 |   33.0 |    24.5% | $0.61 |    $0.20 |     2.9 |
|  31 | codex  |        3 |   1 |       74 |  36 |  19 |      107.0 |   33.0 |    24.0% | $0.64 |    $0.20 |     2.8 |
|  32 | codex  |        3 |   0 |       74 |  34 |  21 |      100.7 |   26.7 |    22.1% | $0.55 |    $0.21 |     2.4 |
|  33 | codex  |        3 |   1 |       75 |  35 |  20 |      104.7 |   29.7 |    22.4% | $0.57 |    $0.22 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       11.1 |    2.1 |    16.2% |       – |
| all sources | Chao2     |        33 |       75 |       33.0 |   29.7 |    22.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                                              | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Changing tear size leaves the original tear configuration active                                                                        | src/react/stories/TearOut.stories.tsx:222 (TearOut)                                                |     1 |     3 | medium   |
| D2  | Bounce retains every completed timeout handle                                                                                           | src/react/stories/Throttling.stories.tsx:209 (BounceDemo)                                          |     1 |     3 | low      |
| D3  | Send to main moves the previously focused panel after focus changes within one root                                                     | src/react/stories/Workspace.stories.tsx:160 (FocusedRoot)                                          |     1 |     3 | medium   |
| D4  | Truth vs. Published misses truth-only changes                                                                                           | src/react/stories/Throttling.stories.tsx:539 (TvpDemo)                                             |     1 |     3 | medium   |
| D5  | Bounce initially reports an already open gate during a fresh dwell                                                                      | src/react/stories/Throttling.stories.tsx:175 (BounceDemo)                                          |     1 |     1 | low      |
| D6  | Keyboard users cannot switch away from the selected tear-out tab                                                                        | src/react/stories/TearOut.stories.tsx:147 (PanelStack)                                             |     1 |     3 | medium   |
| D7  | The tear-out caption promises the cursor position even when the panel must be clamped                                                   | src/react/stories/TearOut.stories.tsx:238 (TearOut)                                                |     1 |     3 | low      |
| D8  | Bounce reports a reset as published even when the reset never lands                                                                     | src/react/stories/Throttling.stories.tsx:145 (BounceDemo)                                          |     2 |     1 | medium   |
| D9  | The drawer motif paints its handle in the same fill as the drawer body, so the handle cannot be seen                                    | src/react/stories/board-art.ts:97 (MOTIFS.drawer)                                                  |     2 |     1 | low      |
| D10 | Bounce replay suppresses a transition even when dwell is set to zero                                                                    | src/react/stories/Throttling.stories.tsx:204 (BounceDemo)                                          |     3 |     1 | low      |
| D11 | Cooper barrel bands are drawn past the edge of the barrel silhouette                                                                    | src/react/stories/board-art.ts:423 (MOTIFS.barrel)                                                 |     3 |     1 | low      |
| D12 | Tear-out tabs have no accessible relationship (e.g. aria-controls/tabpanel) to the content they display                                 | src/react/stories/TearOut.stories.tsx:116 (Tab)                                                    |     4 |     5 | low      |
| D13 | Bounce keeps an unbounded transition history that grows without limit                                                                   | src/react/stories/Throttling.stories.tsx:145 (BounceDemo)                                          |     4 |     4 | low      |
| D14 | Changing flood controls leaves the old store running its reveal schedule                                                                | src/react/stories/Throttling.stories.tsx:416 (ColdStartFlood)                                      |     4 |     2 | low      |
| D15 | Workspace toggles announce a state opposite to their action labels                                                                      | src/react/stories/Workspace.stories.tsx:116 (Toggle)                                               |     4 |     2 | low      |
| D16 | Worktree removal buttons share accessible names, so assistive tech cannot tell them apart                                               | src/react/stories/Workspace.stories.tsx:299 (WorktreeColumn)                                       |     4 |     1 | low      |
| D17 | A longer noun inside an "of" phrase overrides the card's primary noun when picking a motif                                              | src/react/stories/board-art.ts:720 (motifFor)                                                      |     4 |     4 | low      |
| D18 | Adding worktrees makes the Remove controls in neighboring rows overlap each other                                                       | src/react/stories/Workspace.stories.tsx:372 (WorktreeRow)                                          |     5 |     2 | low      |
| D19 | Reset can leave panels already published by the previous run showing in the next cold-start run                                         | src/react/stories/Throttling.stories.tsx:371 (FloodDemo reset)                                     |     5 |     2 | medium   |
| D20 | On replay, Bounce describes the wrong number of transitions                                                                             | src/react/stories/Throttling.stories.tsx:211 (BounceDemo)                                          |     6 |     1 | low      |
| D21 | Card nouns in plural form don't match their motif and lose their assigned artwork                                                       | src/react/stories/board-art.ts:722 (motifFor)                                                      |     6 |     1 | low      |
| D22 | The Unbroken Ring card isn't matched to its motif and falls back to generic artwork                                                     | src/react/stories/board-art.ts:722 (motifFor)                                                      |     6 |     1 | low      |
| D23 | Unmounting/leaving the flood story does not stop the old store, which keeps publishing waves                                            | src/react/stories/Throttling.stories.tsx:347 (FloodDemo)                                           |     7 |     2 | low      |
| D24 | Bounce story leaves its store's publisher timers running after the store is abandoned                                                   | src/react/stories/Throttling.stories.tsx:284 (Bounce)                                              |     8 |     1 | low      |
| D25 | Truth vs. Published story leaves its store's publisher timers running after the store is abandoned                                      | src/react/stories/Throttling.stories.tsx:581 (TruthVsPublished)                                    |     8 |     1 | low      |
| D26 | Spirit Level and Rolling Pin motifs are drawn floating above the ground line                                                            | src/react/stories/board-art.ts:131 (MOTIFS.level), src/react/stories/board-art.ts:176 (MOTIFS.pin) |     8 |     1 | low      |
| D27 | Inactive tear-out tabs all point aria-controls at the active tab's panel, so assistive tech links each tab to the wrong content         | src/react/stories/TearOut.stories.tsx:148 (PanelStack)                                             |     9 |     5 | low      |
| D28 | Bounce charges the whole pending episode's duration to the final transition instead of to each transition                               | src/react/stories/Throttling.stories.tsx:114 (resolveRows)                                         |     9 |     1 | low      |
| D29 | Bounce displays a getPending call that requires a node ID, so the code it shows is not valid usage                                      | src/react/stories/Throttling.stories.tsx:237 (BounceDemo)                                          |     9 |     2 | low      |
| D30 | Even the largest flood batch size leaves one panel over for a second wave, so the story never shows a single-wave flood                 | src/react/stories/Throttling.stories.tsx:454 (ColdStartFlood.argTypes)                             |     9 |     3 | low      |
| D31 | The Dish Rack motif's artwork stops above the ground line instead of resting on it                                                      | src/react/stories/board-art.ts:31 (MOTIFS.rack)                                                    |     9 |     1 | low      |
| D32 | ASizedRootLeftAlone leaves an invisible Dock node in the store                                                                          | src/react/stories/Workspace.stories.tsx:249 (ASizedRootLeftAlone)                                  |    10 |     1 | low      |
| D33 | During a tab reorder, the tab marked as selected can differ from the panel body being shown                                             | src/react/stories/TearOut.stories.tsx:146 (PanelStack)                                             |    11 |     1 | low      |
| D34 | Sequential keyboard focus skips the selected tab's body                                                                                 | src/react/stories/TearOut.stories.tsx:152 (PanelStack)                                             |    13 |     1 | low      |
| D35 | A drop outside the worktree row can move a panel into a clipped column                                                                  | src/react/stories/Workspace.stories.tsx:308 (WorktreeColumn)                                       |    13 |     1 | medium   |
| D36 | The scroll motif is drawn floating above the advertised ground line                                                                     | src/react/stories/board-art.ts:252 (MOTIFS.scroll)                                                 |    13 |     1 | low      |
| D37 | The tear-out tab list has no accessible name                                                                                            | src/react/stories/TearOut.stories.tsx:240 (PanelStackTabs)                                         |    14 |     2 | low      |
| D38 | A torn-out palette has no keyboard action to dock it                                                                                    | src/react/stories/TearOut.stories.tsx:274 (Palette)                                                |    14 |     2 | medium   |
| D39 | Keyboard navigation skips worktree panels                                                                                               | src/react/stories/Workspace.stories.tsx:386 (WorktreeZones)                                        |    14 |     2 | medium   |
| D40 | Removing a worktree sends keyboard focus back to the document                                                                           | src/react/stories/Workspace.stories.tsx:325 (WorktreeColumn)                                       |    14 |     3 | low      |
| D41 | The coat-hook and shoe-horn silhouette ends above the declared ground line                                                              | src/react/stories/board-art.ts:65 (MOTIFS.hook)                                                    |    14 |     2 | low      |
| D42 | Rehoming worktrees squeezes the panels it keeps until their controls can no longer be used                                              | src/react/stories/Workspace.stories.tsx:279 (zoneNode)                                             |    15 |     1 | low      |
| D43 | Tab key handling ignores modifier keys, so modified browser navigation shortcuts activate a tab and the browser navigation is cancelled | src/react/stories/TearOut.stories.tsx:210 (PanelStackTabs)                                         |    15 |     3 | low      |
| D44 | Tearing out the tab that has keyboard focus loses keyboard focus                                                                        | src/react/stories/TearOut.stories.tsx:208 (PanelStackTabs)                                         |    16 |     2 | low      |
| D45 | Flood story still says publication is staged when throttling is switched off                                                            | src/react/stories/Throttling.stories.tsx:402 (FloodDemo)                                           |    16 |     2 | low      |
| D46 | Starting Bounce drops keyboard focus before a replay is possible                                                                        | src/react/stories/Throttling.stories.tsx:246 (BounceDemo)                                          |    17 |     1 | low      |
| D47 | Themed cards whose generated names contain nouns with existing motifs are not mapped to those motifs in NOUN_ART                        | src/react/stories/board-art.ts:592 (NOUN_ART)                                                      |    17 |     4 | low      |
| D48 | A docking preview over the tab stack leaves a tab marked selected with no panel body shown for it                                       | src/react/stories/TearOut.stories.tsx:247 (PanelStackTabs)                                         |    18 |     5 | medium   |
| D49 | Bounce's caption still describes transitions being suppressed when throttling is switched off                                           | src/react/stories/Throttling.stories.tsx:230 (BounceDemo)                                          |    18 |     2 | low      |
| D50 | A swipe that starts on a worktree panel cannot scroll the row to worktrees that are offscreen                                           | src/react/stories/Workspace.stories.tsx:105 (CHROME)                                               |    18 |     2 | medium   |
| D51 | Keyboard users have no way to tear a tab out of the tab stack into a palette                                                            | src/react/stories/TearOut.stories.tsx:274 (Palette)                                                |    19 |     1 | medium   |
| D52 | Changing throttle controls that have no effect while throttling is off still resets the unthrottled demonstrations                      | src/react/stories/Throttling.stories.tsx:303 (Bounce)                                              |    19 |     1 | low      |
| D53 | Sidebar readout shows its saved width while the sidebar actually fills the row                                                          | src/react/stories/Workspace.stories.tsx:177 (Readout)                                              |    20 |     2 | low      |
| D54 | A right-to-left tab strip inserts dropped tabs at the opposite end                                                                      | src/react/stories/TearOut.stories.tsx:171 (PanelStack)                                             |    20 |     1 | low      |
| D55 | The turnip motif draws its leaves disconnected from the root                                                                            | src/react/stories/board-art.ts:559 (MOTIFS.turnip)                                                 |    20 |     1 | low      |
| D56 | On narrow screens the tear-out controls start outside the initial viewport                                                              | src/react/stories/TearOut.stories.tsx:332 (TearOut)                                                |    22 |     1 | medium   |
| D57 | The flood wave guidance doesn't say that the parent record takes up one batch slot, so its wave count is wrong                          | src/react/stories/Throttling.stories.tsx:400 (FloodDemo)                                           |    22 |     1 | low      |
| D58 | Keyboard tab navigation moves opposite to the visual direction in a right-to-left tab strip                                             | src/react/stories/TearOut.stories.tsx:289 (PanelStackTabs)                                         |    24 |     5 | medium   |
| D59 | A keyboard tear during a dock preview can strand the tab without a visible palette                                                      | src/react/stories/TearOut.stories.tsx:276 (PanelStackTabs)                                         |    24 |     4 | medium   |
| D60 | The dwell countdown uses a different clock from the gate deadline                                                                       | src/react/stories/Throttling.stories.tsx:147 (BounceDemo)                                          |    24 |     5 | low      |
| D61 | Pointer-tearing the final focused tab leaves keyboard focus on the document body                                                        | src/react/stories/TearOut.stories.tsx:259 (PanelStackTabs)                                         |    24 |     2 | low      |
| D62 | Bounce's source example describes coalesced as a count of internal writes                                                               | src/react/stories/Throttling.stories.tsx:110 (resolveRows)                                         |    25 |     1 | low      |
| D63 | Repeated keyboard tears place palettes over earlier ones, leaving the earlier palettes' Dock controls covered                           | src/react/stories/TearOut.stories.tsx:280 (PanelStackTabs.onTabKeyDown)                            |    26 |     2 | medium   |
| D64 | Workspace toggle names describe the opposite of their pressed states                                                                    | src/react/stories/Workspace.stories.tsx:124 (ResizeLock and ZoomToggle)                            |    26 |     1 | low      |
| D65 | Themed card names containing boxes or keys fall back to the generic sigil instead of their motif                                        | src/react/stories/board-art.ts:592 (NOUN_ART)                                                      |    26 |     1 | low      |
| D66 | Send to main drops keyboard focus when the move completes                                                                               | src/react/stories/Workspace.stories.tsx:168 (FocusedRoot)                                          |    27 |     1 | low      |
| D67 | Switching the Zoom Frame preset control keeps the wrong store                                                                           | src/react/stories/ZoomFrame.stories.tsx:200 (InScrollers)                                          |    29 |     5 | medium   |
| D68 | The shadow-root Zone case loses the preset stylesheet                                                                                   | src/react/stories/ZoomFrame.stories.tsx:171 (ShadowHost)                                           |    29 |     2 | low      |
| D69 | A keyboard tear can paint a palette over an existing palette's Dock button                                                              | src/react/stories/TearOut.stories.tsx:290 (PanelStackTabs)                                         |    29 |     1 | low      |
| D70 | Nearest-tile insertion uses the wrong side in a reflected layout                                                                        | src/react/stories/nearestDropRect.ts:30 (nearestInsertIntent)                                      |    29 |     2 | low      |
| D71 | Holding Shift+Enter can tear a tab out and dock it again on the same press                                                              | src/react/stories/TearOut.stories.tsx:282 (PanelStackTabs)                                         |    30 |     2 | low      |
| D72 | The cloth motif's art floats above the declared ground line                                                                             | src/react/stories/board-art.ts:93 (MOTIFS.cloth)                                                   |    30 |     1 | low      |
| D73 | Scaling a story frame makes the strategy map undercount group chrome                                                                    | src/react/stories/map-insets.tsx:61 (useReportMapInsets)                                           |    30 |     1 | low      |
| D74 | Pruned tree groups leave stale measurements in the map cache                                                                            | src/react/stories/map-insets.tsx:73 (useReportMapInsets)                                           |    31 |     3 | low      |
| D75 | The zoom story changes the strip layout when switching rendering APIs                                                                   | src/react/stories/ZoomFrame.stories.tsx:152 (Scroller)                                             |    33 |     1 | low      |
