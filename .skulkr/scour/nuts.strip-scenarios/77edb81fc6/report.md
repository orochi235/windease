# nuts.strip-scenarios: saturation

Repeated blind reviews of the area `nuts.strip-scenarios` (15 files, 990 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.3%); the next defect would cost about $0.36, over the limit of $0.33 (4× the $0.08 going rate). The next defect should cost about $0.36. `skulkr scour report nuts.strip-scenarios` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         8 |       13 |       15.7 |    2.7 |    16.3% |       – |
| all sources | Chao2     |         8 |       13 |        5.0 |    2.7 |    16.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Ordinary Firefox tabs can be reordered ahead of the pinned tabs                                   | src/nuts/strip-scenarios.ts:59 (firefoxPinned)                     |     – |     0 | medium   |
| D2  | The tmux status line keeps showing the zoom marker after unzooming                                | src/nuts/strip-scenarios.ts:178 (TMUX_ZOOMED_CSS)                  |     – |     0 | low      |
| D3  | Clicking a Firefox tab leaves the previously active tab highlighted                               | src/nuts/strip-scenarios.ts:682 (Firefox presets)                  |     – |     0 | low      |
| D4  | Dragging a pinned Firefox tab into the ordinary tabs breaks the leading pinned block              | src/nuts/strip-scenarios/presets/firefox.ts:54 (FIREFOX_PRESETS)   |     1 |     3 | medium   |
| D5  | Merging Blender areas leaves an empty strip instead of expanding the surviving area               | src/nuts/strip-scenarios/presets/blender.ts:86 (BLENDER_PRESETS)   |     1 |     2 | medium   |
| D6  | Scrolled Firefox tabs show through the pinned tabs                                                | src/nuts/strip-scenarios/presets/firefox.ts:35 (FIREFOX_CSS)       |     1 |     2 | medium   |
| D7  | Dragging the VS Code panel divider up can hide the editor completely                              | src/nuts/strip-scenarios/presets/vscode.ts:65 (VSCODE_PRESETS)     |     1 |     1 | medium   |
| D8  | The tmux even-horizontal fixture makes its last pane nearly five times as wide as the other panes | src/nuts/strip-scenarios/presets/tmux.ts:52 (TMUX_PRESETS)         |     1 |     3 | low      |
| D9  | The Emacs preset describes a split sequence that cannot produce its starting layout               | src/nuts/strip-scenarios/presets/emacs.ts:24 (EMACS_PRESETS)       |     2 |     2 | low      |
| D10 | The acme layout box cannot reorder a window                                                       | src/nuts/strip-scenarios/presets/acme.ts:48 (ACME_PRESETS)         |     3 |     3 | low      |
| D11 | The Slack fixture does not exercise the unequal-floor redistribution it describes                 | src/nuts/strip-scenarios/presets/slack.ts:24 (SLACK_PRESETS)       |     3 |     1 | low      |
| D12 | Vertical swipes started on a tab cannot scroll the page in the three-tab Firefox preset           | src/nuts/strip-scenarios/presets/firefox.ts:90 (FIREFOX_PRESETS)   |     4 |     2 | medium   |
| D13 | Obsidian's readable-width cap blocks narrowing the Files sidebar                                  | src/nuts/strip-scenarios/presets/obsidian.ts:27 (OBSIDIAN_PRESETS) |     4 |     1 | low      |
