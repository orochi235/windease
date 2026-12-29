# nuts.strip-scenarios: saturation

Repeated blind reviews of the area `nuts.strip-scenarios` (16 files, 990 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: D41 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr ledger report nuts.strip-scenarios` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.40 |    $0.08 |     2.0 |
|   2 | codex  |        2 |   1 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $0.30 |    $0.12 |     1.3 |
|   3 | codex  |        3 |   2 |        8 |   6 |   2 |       14.0 |    6.0 |    45.0% | $0.37 |    $0.13 |     1.6 |
|   4 | codex  |        4 |   2 |       10 |   6 |   4 |       13.4 |    3.4 |    29.7% | $0.33 |    $0.14 |     1.6 |
|   5 | codex  |        6 |   0 |       10 |   3 |   4 |       10.9 |    0.9 |     9.0% | $0.37 |    $0.18 |     1.8 |
|   6 | codex  |        5 |   5 |       15 |   8 |   4 |       21.7 |    6.7 |    26.7% | $0.42 |    $0.15 |     1.8 |
|   7 | codex  |        4 |   1 |       16 |   6 |   7 |       18.2 |    2.2 |    14.9% | $0.35 |    $0.16 |     1.4 |
|   8 | codex  |        3 |   3 |       19 |   9 |   7 |       24.1 |    5.1 |    23.0% | $0.34 |    $0.15 |     1.4 |
|   9 | codex  |        4 |   1 |       20 |   8 |   8 |       23.6 |    3.6 |    17.8% | $0.35 |    $0.16 |     1.4 |
|  10 | codex  |        4 |   2 |       22 |   9 |   8 |       26.6 |    4.6 |    18.8% | $0.35 |    $0.16 |     1.5 |
|  11 | codex  |        3 |   0 |       22 |   9 |   6 |       28.1 |    6.1 |    18.5% | $0.37 |    $0.18 |     1.8 |
|  12 | codex  |        2 |   0 |       22 |   9 |   5 |       29.4 |    7.4 |    18.2% | $0.35 |    $0.20 |     1.6 |
|  13 | codex  |        3 |   3 |       25 |  12 |   5 |       38.3 |   13.3 |    23.4% | $0.47 |    $0.19 |     2.5 |
|  14 | codex  |        2 |   0 |       25 |  10 |   7 |       31.6 |    6.6 |    18.1% | $0.35 |    $0.21 |     1.5 |
|  15 | codex  |        3 |   1 |       26 |  11 |   5 |       37.3 |   11.3 |    19.5% | $0.39 |    $0.21 |     1.7 |
|  16 | codex  |        3 |   2 |       28 |  13 |   5 |       43.8 |   15.8 |    22.1% | $0.39 |    $0.21 |     2.1 |
|  17 | codex  |        3 |   2 |       30 |  15 |   5 |       51.2 |   21.2 |    24.4% | $0.34 |    $0.21 |     1.6 |
|  18 | codex  |        3 |   1 |       31 |  16 |   5 |       55.2 |   24.2 |    24.9% | $0.31 |    $0.21 |     1.2 |
|  19 | codex  |        2 |   2 |       33 |  18 |   5 |       63.7 |   30.7 |    27.3% | $0.29 |    $0.21 |     1.2 |
|  20 | codex  |        2 |   0 |       33 |  16 |   7 |       50.4 |   17.4 |    23.2% | $0.36 |    $0.22 |     1.7 |
|  21 | codex  |        3 |   2 |       35 |  18 |   6 |       60.7 |   25.7 |    25.2% | $0.38 |    $0.22 |     1.7 |
|  22 | codex  |        3 |   1 |       36 |  19 |   5 |       70.5 |   34.5 |    25.7% | $0.35 |    $0.22 |     1.4 |
|  23 | codex  |        2 |   0 |       36 |  19 |   5 |       70.5 |   34.5 |    25.1% | $0.32 |    $0.23 |     1.2 |
|  24 | codex  |        4 |   1 |       37 |  19 |   6 |       65.8 |   28.8 |    23.7% | $0.34 |    $0.23 |     2.1 |
|  25 | codex  |        4 |   4 |       41 |  23 |   6 |       83.3 |   42.3 |    27.5% | $0.40 |    $0.22 |     1.9 |
|  26 | codex  |        2 |   0 |       41 |  21 |   8 |       67.5 |   26.5 |    24.3% | $0.33 |    $0.23 |     1.7 |
|  27 | codex  |        3 |   1 |       42 |  22 |   6 |       80.8 |   38.8 |    24.8% | $0.31 |    $0.23 |     1.6 |
|  28 | codex  |        5 |   2 |       44 |  23 |   7 |       80.4 |   36.4 |    24.4% | $0.45 |    $0.23 |     2.6 |
|  29 | codex  |        4 |   1 |       45 |  23 |   8 |       76.9 |   31.9 |    23.4% | $0.35 |    $0.23 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |       11.2 |    3.2 |    17.8% |       – |
| all sources | Chao2     |        32 |       48 |       29.0 |   37.8 |    24.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                                                                | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Ordinary Firefox tabs can be reordered ahead of the pinned tabs                                                           | src/nuts/strip-scenarios.ts:59 (firefoxPinned)                                                                       |     – |     0 | medium   |
| D2  | The tmux status line keeps showing the zoom marker after unzooming                                                        | src/nuts/strip-scenarios.ts:178 (TMUX_ZOOMED_CSS)                                                                    |     – |     0 | low      |
| D3  | Clicking a Firefox tab leaves the previously active tab highlighted                                                       | src/nuts/strip-scenarios.ts:682 (Firefox presets)                                                                    |     – |     0 | low      |
| D4  | Dragging a pinned Firefox tab into the ordinary tabs breaks the leading pinned block                                      | src/nuts/strip-scenarios/presets/firefox.ts:54 (FIREFOX_PRESETS)                                                     |     1 |     3 | medium   |
| D5  | Merging Blender areas leaves an empty strip instead of expanding the surviving area                                       | src/nuts/strip-scenarios/presets/blender.ts:86 (BLENDER_PRESETS)                                                     |     1 |     2 | medium   |
| D6  | Scrolled Firefox tabs show through the pinned tabs                                                                        | src/nuts/strip-scenarios/presets/firefox.ts:35 (FIREFOX_CSS)                                                         |     1 |     2 | medium   |
| D7  | Dragging the VS Code panel divider up can hide the editor completely                                                      | src/nuts/strip-scenarios/presets/vscode.ts:65 (VSCODE_PRESETS)                                                       |     1 |     1 | medium   |
| D8  | The tmux even-horizontal fixture makes its last pane nearly five times as wide as the other panes                         | src/nuts/strip-scenarios/presets/tmux.ts:52 (TMUX_PRESETS)                                                           |     1 |     3 | low      |
| D9  | The Emacs preset describes a split sequence that cannot produce its starting layout                                       | src/nuts/strip-scenarios/presets/emacs.ts:24 (EMACS_PRESETS)                                                         |     2 |     2 | low      |
| D10 | The acme layout box cannot reorder a window                                                                               | src/nuts/strip-scenarios/presets/acme.ts:48 (ACME_PRESETS)                                                           |     3 |     3 | low      |
| D11 | The Slack fixture does not exercise the unequal-floor redistribution it describes                                         | src/nuts/strip-scenarios/presets/slack.ts:24 (SLACK_PRESETS)                                                         |     3 |     1 | low      |
| D12 | Vertical swipes started on a tab cannot scroll the page in the three-tab Firefox preset                                   | src/nuts/strip-scenarios/presets/firefox.ts:90 (FIREFOX_PRESETS)                                                     |     4 |     2 | medium   |
| D13 | Obsidian's readable-width cap blocks narrowing the Files sidebar                                                          | src/nuts/strip-scenarios/presets/obsidian.ts:27 (OBSIDIAN_PRESETS)                                                   |     4 |     1 | low      |
| D14 | Sticky pinned Firefox tabs can cover the focused tab                                                                      | src/nuts/strip-scenarios/presets/firefox.ts:38 (FIREFOX_CSS)                                                         |     6 |     3 | medium   |
| D15 | All three pinned Firefox tabs look the same, so they cannot be told apart                                                 | src/nuts/strip-scenarios/presets/firefox.ts:39 (FIREFOX_CSS)                                                         |     6 |     1 | low      |
| D16 | Resize hit areas cover the drag handles of collapsed acme windows, so those windows cannot be dragged                     | src/nuts/strip-scenarios/presets/acme.ts:48 (ACME_PRESETS)                                                           |     6 |     3 | medium   |
| D17 | The Obsidian note can grow larger than its own layout slot                                                                | src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)                                                        |     6 |     3 | low      |
| D18 | Dragging the outer VS Code seam can hide the protected editor by shrinking its parent                                     | src/nuts/strip-scenarios/presets/vscode.ts:60 (VSCODE_PRESETS)                                                       |     6 |     3 | medium   |
| D19 | Zooming Firefox's pinned strip removes the tablist's keyboard entry point                                                 | src/nuts/strip-scenarios/presets/firefox.ts:66 (FIREFOX_PRESETS)                                                     |     7 |     1 | medium   |
| D20 | Blender's main seam can shrink the right column below the space its two headers need                                      | src/nuts/strip-scenarios/presets/blender.ts:84 (BLENDER_PRESETS)                                                     |     8 |     5 | medium   |
| D21 | Acme's normal-height tags clip their own header                                                                           | src/nuts/strip-scenarios/presets/acme.ts:23 (ACME_CSS)                                                               |     8 |     1 | low      |
| D22 | Firefox's hover color hides the selected-tab indicator right after a tab is clicked                                       | src/nuts/strip-scenarios/presets/firefox.ts:34 (FIREFOX_CSS)                                                         |     8 |     2 | low      |
| D23 | The negative stored-size fixture collapses both panes when the invalid size is ignored                                    | src/nuts/strip-scenarios/pathological.ts:87 (PATHOLOGICAL)                                                           |     9 |     1 | low      |
| D24 | Merging at a recursive Blender divider can destroy every editor on the subdivided side                                    | src/nuts/strip-scenarios/presets/blender.ts:24 (blenderSplits)                                                       |    10 |     1 | medium   |
| D25 | Scrolling right in a narrow tmux preview hides the status text                                                            | src/nuts/strip-scenarios/presets/tmux.ts:9 (TMUX_CSS), src/nuts/strip-scenarios/presets/tmux.ts:24 (TMUX_ZOOMED_CSS) |    10 |     1 | low      |
| D26 | Overshooting the Blender workspace seam can destroy several editors at once                                               | src/nuts/strip-scenarios/presets/blender.ts:81 (BLENDER_PRESETS)                                                     |    13 |     5 | medium   |
| D27 | Blender keeps a two-header height floor after the right column is down to one editor                                      | src/nuts/strip-scenarios/presets/blender.ts:85 (BLENDER_PRESETS)                                                     |    13 |     5 | low      |
| D28 | An Acme sliver can intercept a neighboring movable seam                                                                   | src/nuts/strip-scenarios/presets/acme.ts:17 (ACME_CSS)                                                               |    13 |     1 | low      |
| D29 | Merging an area in the recursive Blender preset leaves a blank strip                                                      | src/nuts/strip-scenarios/presets/blender.ts:25 (blenderSplits)                                                       |    15 |     1 | medium   |
| D30 | The preferred-size cap fixture yields the same layout when the preferred size is dropped, so it does not exercise the cap | src/nuts/strip-scenarios/pathological.ts:65 (PATHOLOGICAL)                                                           |    16 |     1 | low      |
| D31 | Merging a recursively split Blender area leaves the survivor protected from further merges                                | src/nuts/strip-scenarios/presets/blender.ts:24 (blenderSplits)                                                       |    16 |     1 | low      |
| D32 | The acme layout box is visually clipped out of the collapsed windows                                                      | src/nuts/strip-scenarios/presets/acme.ts:26 (ACME_CSS)                                                               |    17 |     1 | low      |
| D33 | The Obsidian note loses its entire content width at the allowed resize floor                                              | src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)                                                        |    17 |     1 | low      |
| D34 | Obsidian's 700px readable-line cap includes the note's padding, leaving only 636px for the note's content                 | src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)                                                        |    18 |     1 | low      |
| D35 | Acme dividers lose their keyboard focus indicator                                                                         | src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)                                                               |    19 |     6 | medium   |
| D36 | Merging a zoomed Blender split silently exits zoom                                                                        | src/nuts/strip-scenarios/presets/blender-merge.ts:37 (settleSplit)                                                   |    19 |     5 | medium   |
| D37 | Flattening a Blender split drops its fixed extent                                                                         | src/nuts/strip-scenarios/presets/blender-merge.ts:48 (flatten)                                                       |    21 |     1 | medium   |
| D38 | Acme's clipped resize targets still overlap beside one-pixel windows                                                      | src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)                                                               |    21 |     2 | low      |
| D39 | The 40-pane tmux demo never marks a zoomed window in its status line                                                      | src/nuts/strip-scenarios/presets/tmux.ts:10 (TMUX_CSS)                                                               |    22 |     1 | low      |
| D40 | A Blender split with no surviving editors is left in the layout instead of being removed                                  | src/nuts/strip-scenarios/presets/blender-merge.ts:30 (settleSplit)                                                   |    24 |     1 | low      |
| D41 | Flattening a Blender split with a fixed child shrinks the unrelated Timeline                                              | src/nuts/strip-scenarios/presets/blender-merge.ts:76 (flatten)                                                       |    25 |     5 | medium   |
| D42 | Flattening a zoomed Blender split discards its active zoom                                                                | src/nuts/strip-scenarios/presets/blender-merge.ts:51 (settleSlot)                                                    |    25 |     5 | medium   |
| D43 | Flattening a floor-bound Blender column moves the Timeline seam                                                           | src/nuts/strip-scenarios/presets/blender-merge.ts:79 (flatten)                                                       |    25 |     1 | medium   |
| D44 | A hidden Blender editor takes share away from its visible sibling during flattening                                       | src/nuts/strip-scenarios/presets/blender-merge.ts:71 (flatten)                                                       |    25 |     2 | low      |
| D45 | Moving the last competing area out of a Blender split leaves a redundant split in the layout                              | src/nuts/strip-scenarios/presets/blender-merge.ts:12 (followBlenderMerges)                                           |    27 |     1 | low      |
| D46 | Flattening a Blender split drops the fixed split's saved extent when every child has a pixel size                         | src/nuts/strip-scenarios/presets/blender-merge.ts:84 (flatten)                                                       |    28 |     1 | medium   |
| D47 | Flattening a Blender split can shrink a surviving editor below its header floor                                           | src/nuts/strip-scenarios/presets/blender-merge.ts:76 (flatten)                                                       |    28 |     2 | medium   |
| D48 | Flattening a share-sized Blender split moves its outer seam                                                               | src/nuts/strip-scenarios/presets/blender-merge.ts:67 (flatten)                                                       |    29 |     1 | low      |
