# stories.exotic: saturation

Repeated blind reviews of the area `stories.exotic` (7 files, 1320 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report stories.exotic` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.26 |    $0.03 |     1.5 |
|   2 | codex  |        9 |   2 |       11 |   4 |   7 |       11.6 |    0.6 |     4.9% | $0.45 |    $0.06 |     1.9 |
|   3 | codex  |       10 |   2 |       13 |   5 |   1 |       16.3 |    3.3 |    14.9% | $0.48 |    $0.09 |     1.9 |
|   4 | codex  |        5 |   3 |       16 |   8 |   0 |       37.0 |   21.0 |    22.1% | $0.42 |    $0.10 |     2.4 |
|   5 | codex  |        7 |   4 |       20 |  10 |   2 |       40.0 |   20.0 |    22.7% | $0.43 |    $0.10 |     2.4 |
|   6 | codex  |        5 |   2 |       22 |  12 |   0 |       77.0 |   55.0 |    25.7% | $0.48 |    $0.11 |     2.3 |
|   7 | codex  |        7 |   6 |       28 |  18 |   0 |      159.1 |  131.1 |    33.9% | $0.50 |    $0.11 |     2.6 |
|   8 | codex  |        6 |   2 |       30 |  18 |   2 |      100.9 |   70.9 |    30.1% | $0.53 |    $0.12 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         8 |       30 |        8.0 |   70.9 |    30.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                         | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | The desktop readout calls an image window the top window while the Layers dock remains above it     | src/react/stories/ExoticDesktop.stories.tsx:182 (Readout)     |     1 |     3 | medium   |
| D2  | Desktop tabs cannot be selected by keyboard in the Chrome preset                                    | src/react/stories/ExoticDesktop.stories.tsx:76 (Tab)          |     1 |     3 | medium   |
| D3  | Pack's JSX and Mechanics tabs describe the preset strategy after a strategy override                | src/react/stories/ExoticPack.stories.tsx:123 (Scenarios)      |     1 |     3 | medium   |
| D4  | The active Chrome tab opens outside the visible tab strip                                           | src/react/stories/ExoticDesktop.stories.tsx:91 (TabStrip)     |     1 |     6 | medium   |
| D5  | The Strip zoom selector offers a hidden pane as a zoom target                                       | src/react/stories/ExoticStrip.stories.tsx:79 (Zoom)           |     1 |     3 | medium   |
| D6  | Dragging a Dockview tab by its label never starts a drag                                            | src/react/stories/ExoticTrees.stories.tsx:28 (TabStrip)       |     1 |     1 | medium   |
| D7  | Floating's live story controls update the instructions while leaving the canvas on its old settings | src/react/stories/Floating.stories.tsx:175 (FloatingZone)     |     1 |     3 | medium   |
| D8  | The Flow demo keeps a fixed grid width when the window narrows                                      | src/react/stories/FlowMode.stories.tsx:109 (FlowVersusPlaced) |     1 |     4 | medium   |
| D9  | Toggling flow mode by keyboard discards focus                                                       | src/react/stories/FlowMode.stories.tsx:82 (FlowVersusPlaced)  |     1 |     3 | low      |
| D10 | Photoshop dock tabs cannot reliably be torn out by touch                                            | src/react/stories/ExoticDesktop.stories.tsx:70 (Tab)          |     2 |     1 | medium   |
| D11 | Golden Layout's tab strip leaves part of its reserved header inactive                               | src/react/stories/ExoticTrees.stories.tsx:54 (chrome.group)   |     2 |     1 | low      |
| D12 | The trading desk story clips its absolutely positioned tickets at laptop viewport sizes             | src/react/stories/ExoticTrees.stories.tsx:93 (Tree)           |     3 |     1 | medium   |
| D13 | The Grafana tile badge shows the requested span rather than the span the layout clamped it to       | src/react/stories/ExoticGrid.stories.tsx:29 (spanLabel)       |     3 |     1 | low      |
| D14 | Figma clips the frames that sit above and left of the canvas origin                                 | src/react/stories/ExoticDesktop.stories.tsx:288 (PresetView)  |     4 |     1 | medium   |
| D15 | Closing the focused Chrome tab control loses keyboard focus                                         | src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)    |     4 |     3 | medium   |
| D16 | The Trees story clips tabs that no longer fit in their group's tab strip                            | src/react/stories/ExoticTrees.stories.tsx:74 (TabStrip)       |     4 |     5 | medium   |
| D17 | Closing a Chrome tab activates the first tab instead of the neighboring tab the preset promises     | src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)    |     5 |     1 | medium   |
| D18 | Windows 3.1 story says restore is by double-click, but a single click restores                      | src/react/stories/ExoticDesktop.stories.tsx:283 (PresetView)  |     5 |     1 | low      |
| D19 | Tree stack tabs ignore the tablist navigation keys                                                  | src/react/stories/ExoticTrees.stories.tsx:44 (TreeTab)        |     5 |     1 | medium   |
| D20 | Floating can place the legend at startup in a corner the story disables                             | src/react/stories/Floating.stories.tsx:69 (useZoneStore)      |     5 |     1 | low      |
| D21 | Flow mode ignores vertical drag position when the grid wraps to one column                          | src/react/stories/FlowMode.stories.tsx:32 (makeStore)         |     6 |     1 | medium   |
| D22 | Dragging an icon within a one-row dock cannot insert it between its neighbors                       | src/react/stories/ExoticGrid.stories.tsx:51 (GroupFrame)      |     6 |     1 | medium   |
| D23 | Chrome's tab strip puts every close button in the page's tab order                                  | src/react/stories/ExoticDesktop.stories.tsx:154 (TabStrip)    |     7 |     1 | medium   |
| D24 | Reordering on the Windows 8 Start screen ignores which column the pointer is in                     | src/react/stories/ExoticGrid.stories.tsx:167 (PresetView)     |     7 |     1 | medium   |
| D25 | Google Keep's card list cannot scroll during a reorder drag                                         | src/react/stories/ExoticPack.stories.tsx:120 (Scenarios)      |     7 |     1 | medium   |
| D26 | A touch drag captures the whole overflowing Firefox tab strip                                       | src/react/stories/ExoticStrip.stories.tsx:133 (PresetView)    |     7 |     1 | medium   |
| D27 | Top Layer does not show the layer option changing which floating item is on top                     | src/react/stories/Floating.stories.tsx:101 (useZoneStore)     |     7 |     2 | low      |
| D28 | The flow demo clips part of its last pane when the grid wraps to one column                         | src/react/stories/FlowMode.stories.tsx:107 (FlowVersusPlaced) |     7 |     2 | medium   |
| D29 | The Windows 8 grid's scrolling area extends past the story viewport                                 | src/react/stories/ExoticGrid.stories.tsx:186 (PresetView)     |     8 |     1 | medium   |
| D30 | The Trees layout map is computed for a different viewport than the live canvas                      | src/react/stories/ExoticTrees.stories.tsx:186 (Tree)          |     8 |     1 | low      |
