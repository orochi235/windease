# stories.exotic: saturation

Repeated blind reviews of the area `stories.exotic` (7 files, 1320 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: the next defect would cost about $0.55, over the limit of $0.41 (4× the $0.10 going rate). The next defect should cost about $0.55. `skulkr ledger report stories.exotic` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.26 |    $0.03 |     1.5 |
|   2 | codex  |        9 |   2 |       11 |   4 |   7 |       11.6 |    0.6 |     4.9% | $0.45 |    $0.06 |     1.9 |
|   3 | codex  |       10 |   2 |       13 |   5 |   1 |       16.3 |    3.3 |    14.9% | $0.48 |    $0.09 |     1.9 |
|   4 | codex  |        5 |   3 |       16 |   8 |   0 |       37.0 |   21.0 |    22.8% | $0.42 |    $0.10 |     2.4 |
|   5 | codex  |        7 |   4 |       20 |  10 |   2 |       40.0 |   20.0 |    23.3% | $0.43 |    $0.10 |     2.4 |
|   6 | codex  |        5 |   2 |       22 |  12 |   0 |       77.0 |   55.0 |    26.3% | $0.48 |    $0.11 |     2.3 |
|   7 | codex  |        7 |   6 |       28 |  18 |   0 |      159.1 |  131.1 |    35.3% | $0.50 |    $0.11 |     2.6 |
|   8 | codex  |        6 |   2 |       30 |  18 |   2 |      100.9 |   70.9 |    32.3% | $0.53 |    $0.12 |     2.7 |
|   9 | codex  |        8 |   8 |       38 |  26 |   2 |      188.2 |  150.2 |    41.1% | $0.68 |    $0.11 |     3.5 |
|  10 | codex  |        8 |   7 |       45 |  32 |   3 |      198.6 |  153.6 |    44.8% | $0.60 |    $0.11 |     3.0 |
|  11 | codex  |        8 |   5 |       50 |  35 |   4 |      189.2 |  139.2 |    43.9% | $0.61 |    $0.11 |     3.6 |
|  12 | codex  |        6 |   0 |       50 |  31 |   7 |      112.9 |   62.9 |    35.4% | $0.52 |    $0.12 |     3.3 |
|  13 | codex  |        7 |   2 |       52 |  31 |   7 |      115.4 |   63.4 |    32.8% | $0.64 |    $0.13 |     3.2 |
|  14 | codex  |        5 |   5 |       57 |  36 |   7 |      143.0 |   86.0 |    36.4% | $0.51 |    $0.12 |     2.6 |
|  15 | codex  |        5 |   3 |       60 |  37 |   9 |      131.0 |   71.0 |    35.4% | $0.63 |    $0.13 |     3.1 |
|  16 | codex  |        4 |   1 |       61 |  37 |   8 |      141.2 |   80.2 |    34.3% | $0.49 |    $0.13 |     2.2 |
|  17 | codex  |        3 |   0 |       61 |  37 |   7 |      153.0 |   92.0 |    33.5% | $0.50 |    $0.14 |     2.4 |
|  18 | codex  |        4 |   0 |       61 |  36 |   8 |      137.5 |   76.5 |    31.3% | $0.50 |    $0.15 |     2.3 |
|  19 | codex  |        6 |   6 |       67 |  42 |   8 |      171.4 |  104.4 |    34.9% | $0.70 |    $0.15 |     3.5 |
|  20 | codex  |        5 |   5 |       72 |  47 |   8 |      203.2 |  131.2 |    37.5% | $0.61 |    $0.15 |     2.9 |
|  21 | codex  |        5 |   4 |       76 |  50 |   9 |      208.3 |  132.3 |    38.4% | $0.82 |    $0.15 |     3.9 |
|  22 | codex  |        5 |   2 |       78 |  49 |  12 |      173.5 |   95.5 |    36.0% | $0.71 |    $0.15 |     3.2 |
|  23 | codex  |        4 |   3 |       81 |  51 |  13 |      176.7 |   95.7 |    36.4% | $0.69 |    $0.16 |     3.8 |
|  24 | codex  |        3 |   2 |       83 |  52 |  14 |      175.5 |   92.5 |    36.3% | $0.75 |    $0.16 |     3.8 |
|  25 | codex  |        4 |   1 |       84 |  52 |  13 |      183.8 |   99.8 |    35.4% | $0.78 |    $0.17 |     4.2 |
|  26 | codex  |        3 |   0 |       84 |  50 |  14 |      169.9 |   85.9 |    33.3% | $0.72 |    $0.18 |     3.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         8 |       23 |       37.3 |   14.3 |    35.6% |       – |
| all sources | Chao2     |        26 |       84 |       26.0 |   85.9 |    33.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                             | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | The desktop readout calls an image window the top window while the Layers dock remains above it     | src/react/stories/ExoticDesktop.stories.tsx:182 (Readout)         |     1 |     3 | medium   |
| D2  | Desktop tabs cannot be selected by keyboard in the Chrome preset                                    | src/react/stories/ExoticDesktop.stories.tsx:76 (Tab)              |     1 |     3 | medium   |
| D3  | Pack's JSX and Mechanics tabs describe the preset strategy after a strategy override                | src/react/stories/ExoticPack.stories.tsx:123 (Scenarios)          |     1 |     3 | medium   |
| D4  | The active Chrome tab opens outside the visible tab strip                                           | src/react/stories/ExoticDesktop.stories.tsx:91 (TabStrip)         |     1 |     5 | medium   |
| D5  | The Strip zoom selector offers a hidden pane as a zoom target                                       | src/react/stories/ExoticStrip.stories.tsx:79 (Zoom)               |     1 |     3 | medium   |
| D6  | Dragging a Dockview tab by its label never starts a drag                                            | src/react/stories/ExoticTrees.stories.tsx:28 (TabStrip)           |     1 |     1 | medium   |
| D7  | Floating's live story controls update the instructions while leaving the canvas on its old settings | src/react/stories/Floating.stories.tsx:175 (FloatingZone)         |     1 |     3 | medium   |
| D8  | The Flow demo keeps a fixed grid width when the window narrows                                      | src/react/stories/FlowMode.stories.tsx:109 (FlowVersusPlaced)     |     1 |     3 | medium   |
| D9  | Toggling flow mode by keyboard discards focus                                                       | src/react/stories/FlowMode.stories.tsx:82 (FlowVersusPlaced)      |     1 |     3 | low      |
| D10 | Photoshop dock tabs cannot reliably be torn out by touch                                            | src/react/stories/ExoticDesktop.stories.tsx:70 (Tab)              |     2 |     1 | medium   |
| D11 | Golden Layout's tab strip leaves part of its reserved header inactive                               | src/react/stories/ExoticTrees.stories.tsx:54 (chrome.group)       |     2 |     1 | low      |
| D12 | The trading desk story clips its absolutely positioned tickets at laptop viewport sizes             | src/react/stories/ExoticTrees.stories.tsx:93 (Tree)               |     3 |     1 | medium   |
| D13 | The Grafana tile badge shows the requested span rather than the span the layout clamped it to       | src/react/stories/ExoticGrid.stories.tsx:29 (spanLabel)           |     3 |     1 | low      |
| D14 | Figma clips the frames that sit above and left of the canvas origin                                 | src/react/stories/ExoticDesktop.stories.tsx:288 (PresetView)      |     4 |     1 | medium   |
| D15 | Closing the focused Chrome tab control loses keyboard focus                                         | src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)        |     4 |     3 | medium   |
| D16 | The Trees story clips tabs that no longer fit in their group's tab strip                            | src/react/stories/ExoticTrees.stories.tsx:74 (TabStrip)           |     4 |     3 | medium   |
| D17 | Closing a Chrome tab activates the first tab instead of the neighboring tab the preset promises     | src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)        |     5 |     1 | medium   |
| D18 | Windows 3.1 story says restore is by double-click, but a single click restores                      | src/react/stories/ExoticDesktop.stories.tsx:283 (PresetView)      |     5 |     1 | low      |
| D19 | Tree stack tabs ignore the tablist navigation keys                                                  | src/react/stories/ExoticTrees.stories.tsx:44 (TreeTab)            |     5 |     1 | medium   |
| D20 | Floating can place the legend at startup in a corner the story disables                             | src/react/stories/Floating.stories.tsx:69 (useZoneStore)          |     5 |     1 | low      |
| D21 | Flow mode ignores vertical drag position when the grid wraps to one column                          | src/react/stories/FlowMode.stories.tsx:32 (makeStore)             |     6 |     1 | medium   |
| D22 | Dragging an icon within a one-row dock cannot insert it between its neighbors                       | src/react/stories/ExoticGrid.stories.tsx:51 (GroupFrame)          |     6 |     1 | medium   |
| D23 | Chrome's tab strip puts every close button in the page's tab order                                  | src/react/stories/ExoticDesktop.stories.tsx:154 (TabStrip)        |     7 |     1 | medium   |
| D24 | Reordering on the Windows 8 Start screen ignores which column the pointer is in                     | src/react/stories/ExoticGrid.stories.tsx:167 (PresetView)         |     7 |     1 | medium   |
| D25 | Google Keep's card list cannot scroll during a reorder drag                                         | src/react/stories/ExoticPack.stories.tsx:120 (Scenarios)          |     7 |     1 | medium   |
| D26 | A touch drag captures the whole overflowing Firefox tab strip                                       | src/react/stories/ExoticStrip.stories.tsx:133 (PresetView)        |     7 |     1 | medium   |
| D27 | Top Layer does not show the layer option changing which floating item is on top                     | src/react/stories/Floating.stories.tsx:101 (useZoneStore)         |     7 |     2 | low      |
| D28 | The flow demo clips part of its last pane when the grid wraps to one column                         | src/react/stories/FlowMode.stories.tsx:107 (FlowVersusPlaced)     |     7 |     2 | medium   |
| D29 | The Windows 8 grid's scrolling area extends past the story viewport                                 | src/react/stories/ExoticGrid.stories.tsx:186 (PresetView)         |     8 |     1 | medium   |
| D30 | The Trees layout map is computed for a different viewport than the live canvas                      | src/react/stories/ExoticTrees.stories.tsx:186 (Tree)              |     8 |     1 | low      |
| D31 | Closing a focused Chrome tab with its close button can strand keyboard focus                        | src/react/stories/ExoticDesktop.stories.tsx:169 (TabStrip)        |     9 |     2 | medium   |
| D32 | The Pack scenario picker leaves Ladle's scenario control on the previous scenario                   | src/react/stories/ExoticPack.stories.tsx:72 (Scenarios)           |     9 |     1 | low      |
| D33 | Dock icons lose their visual identities after dragging in another app                               | src/react/stories/ExoticGrid.stories.tsx:108 (Tile)               |     9 |     1 | low      |
| D34 | The Strip preset picker and Ladle control can show different presets                                | src/react/stories/ExoticStrip.stories.tsx:163 (Presets)           |     9 |     1 | low      |
| D35 | A short Sway stack clips tabs that its strategy reserves room to display                            | src/react/stories/ExoticTrees.stories.tsx:77 (TabStrip)           |     9 |     5 | medium   |
| D36 | Tree tabs have no accessible relationship to the content they switch                                | src/react/stories/ExoticTrees.stories.tsx:50 (TreeTab)            |     9 |     3 | low      |
| D37 | Adding panes in Snap Fill can clip the legend's button                                              | src/react/stories/Floating.stories.tsx:168 (FloatingZone)         |     9 |     1 | low      |
| D38 | The flow reorder story gives no visible demonstration of raising a pane                             | src/react/stories/FlowMode.stories.tsx:216 (ReorderFlowZone)      |     9 |     2 | low      |
| D39 | The top-window readout names a window as top while an always-on-top palette sits above it           | src/react/stories/ExoticDesktop.stories.tsx:253 (ReportTopWindow) |    10 |     1 | medium   |
| D40 | iPhone Home Screen reorder can't tell apart drop targets within the same row                        | src/react/stories/ExoticGrid.stories.tsx:83 (GroupFrame)          |    10 |     1 | medium   |
| D41 | Google Keep drops ignore which column the pointer is over                                           | src/react/stories/ExoticPack.stories.tsx:123 (Scenarios)          |    10 |     1 | medium   |
| D42 | In the 150-tab Chrome preset the active tab has no readable label                                   | src/react/stories/ExoticDesktop.stories.tsx:139 (TabStrip)        |    10 |     1 | medium   |
| D43 | addPane skips Pane 5 when the reference floater is enabled                                          | src/react/stories/Floating.stories.tsx:133 (addPane)              |    10 |     3 | low      |
| D44 | The Floating story leaves its root node in the mounted lifecycle state                              | src/react/stories/Floating.stories.tsx:64 (useZoneStore)          |    10 |     1 | low      |
| D45 | Trading-desk instructions point users to a tab stack that does not exist                            | src/react/stories/ExoticTrees.stories.tsx:211 (Tree)              |    10 |     1 | low      |
| D46 | In the Chrome preset, the top-window readout stays blank even though a tab is visible               | src/react/stories/ExoticDesktop.stories.tsx:261 (ReportTopWindow) |    11 |     2 | low      |
| D47 | The packing story has no way to reset Google Keep notes after they are reordered                    | src/react/stories/ExoticPack.stories.tsx:106 (Scenarios)          |    11 |     3 | low      |
| D48 | An app dragged out of the full Pixel page cannot be dropped back into the cell it left empty        | src/react/stories/ExoticGrid.stories.tsx:88 (GroupFrame)          |    11 |     2 | medium   |
| D49 | Chrome and Photoshop tabs have no accessible link to the bodies they activate                       | src/react/stories/ExoticDesktop.stories.tsx:79 (Tab)              |    11 |     2 | low      |
| D50 | Keyboard users must tab through every Firefox app tab to leave the strip                            | src/react/stories/ExoticStrip.stories.tsx:39 (Pane)               |    11 |     1 | low      |
| D51 | Chrome's active tab panel cannot be reached by keyboard navigation                                  | src/react/stories/ExoticDesktop.stories.tsx:216 (chrome.tab)      |    13 |     1 | low      |
| D52 | Keyboard focus cannot reach the selected panel in the tree story's tab stacks                       | src/react/stories/ExoticTrees.stories.tsx:50 (TreeTab)            |    13 |     1 | low      |
| D53 | Desktop reports a minimized icon as the top window after all windows are minimized                  | src/react/stories/ExoticDesktop.stories.tsx:289 (ReportTopWindow) |    14 |     5 | low      |
| D54 | Adding a pane after splitting pane 2 attempts to register a duplicate ID                            | src/react/stories/Floating.stories.tsx:137 (addPane)              |    14 |     5 | medium   |
| D55 | Inactive stack tabs point to panels that are absent from the DOM                                    | src/react/stories/ExoticDesktop.stories.tsx:83 (Tab)              |    14 |     1 | low      |
| D56 | A Photoshop stack keeps its old tab selected while previewing a different pane                      | src/react/stories/ExoticDesktop.stories.tsx:233 (tabs chrome)     |    14 |     1 | low      |
| D57 | A tree stack loses its tab stop while previewing an incoming pane                                   | src/react/stories/ExoticTrees.stories.tsx:99 (TabStrip)           |    14 |     1 | low      |
| D58 | Resizing the Chrome preset can hide its active tab                                                  | src/react/stories/ExoticDesktop.stories.tsx:119 (TabStrip)        |    15 |     1 | low      |
| D59 | The Google Keep shelf override reads horizontal drops as vertical ones                              | src/react/stories/ExoticPack.stories.tsx:147 (Scenarios)          |    15 |     4 | low      |
| D60 | Tab from the initially active Dockview tab stops on its layout wrapper                              | src/react/stories/ExoticTrees.stories.tsx:132 (useTabPanel)       |    15 |     1 | low      |
| D61 | Chrome's selected tab opens outside the visible frame on narrow screens                             | src/react/stories/ExoticDesktop.stories.tsx:115 (TabStrip)        |    16 |     2 | medium   |
| D62 | Desktop presets clip scrollable overflow when they omit the default mode                            | src/react/stories/ExoticDesktop.stories.tsx:387 (PresetView)      |    19 |     1 | medium   |
| D63 | The grid story directs users to drag the body of handle-only tiles                                  | src/react/stories/ExoticGrid.stories.tsx:257 (Presets)            |    19 |     2 | low      |
| D64 | The Windows 8 grid can insert before a tile when dropped beyond the last column                     | src/react/stories/ExoticGrid.stories.tsx:57 (columnDropIntent)    |    19 |     1 | low      |
| D65 | Pack statistics stay on the old layout during a reorder preview                                     | src/react/stories/ExoticPack.stories.tsx:90 (Scenarios)           |    19 |     3 | low      |
| D66 | Splitting pane 2 publishes the split before configuring it                                          | src/react/stories/Floating.stories.tsx:156 (toggleSplit)          |    19 |     2 | low      |
| D67 | Restoring and splitting the legend clips its button                                                 | src/react/stories/Floating.stories.tsx:229 (FloatingZone)         |    19 |     1 | low      |
| D68 | Chrome can start a tab drag when the user tries to swipe the tab strip                              | src/react/stories/ExoticDesktop.stories.tsx:85 (Tab)              |    20 |     1 | medium   |
| D69 | Photoshop's two tab groups have no accessible names                                                 | src/react/stories/ExoticDesktop.stories.tsx:173 (TabStrip)        |    20 |     1 | low      |
| D70 | Golden Layout's tab groups have no accessible names                                                 | src/react/stories/ExoticTrees.stories.tsx:112 (TabStrip)          |    20 |     1 | low      |
| D71 | The restored legend still advertises a drag handle it no longer has                                 | src/react/stories/Floating.stories.tsx:219 (FloatingZone)         |    20 |     3 | low      |
| D72 | Unzooming the Firefox strip can leave its selected tab offscreen                                    | src/react/stories/ExoticStrip.stories.tsx:147 (PresetView)        |    20 |     2 | low      |
| D73 | Closing a background Chrome tab scrolls the strip away to the active tab at the far end             | src/react/stories/ExoticDesktop.stories.tsx:124 (TabStrip)        |    21 |     1 | low      |
| D74 | Pack fill statistic counts only the occupied prefix as if it were the entire fixed atlas            | src/react/stories/ExoticPack.stories.tsx:108 (Scenarios)          |    21 |     2 | medium   |
| D75 | Dragging a focused tab into another stack loses keyboard focus                                      | src/react/stories/ExoticTrees.stories.tsx:73 (TabStrip)           |    21 |     3 | medium   |
| D76 | A taller title band covers the Floating story's own button                                          | src/react/stories/Floating.stories.tsx:226 (FloatingZone)         |    21 |     1 | low      |
| D77 | Dropping a Photoshop tab between dock groups strands it outside any tab strip                       | src/react/stories/ExoticDesktop.stories.tsx:282 (chrome.dock)     |    22 |     1 | medium   |
| D78 | Keyboard activation of Restore Then Split loses focus                                               | src/react/stories/Floating.stories.tsx:283 (FloatingZone)         |    22 |     2 | low      |
| D79 | The Photoshop readout reports tiled chrome as its top window                                        | src/react/stories/ExoticDesktop.stories.tsx:342 (ReportTopWindow) |    23 |     2 | low      |
| D80 | The initial Firefox selection can open outside the visible tab strip                                | src/react/stories/ExoticStrip.stories.tsx:141 (PresetView)        |    23 |     1 | low      |
| D81 | Snap Fill's layer switch removes the window it is meant to compare against                          | src/react/stories/Floating.stories.tsx:110 (useZoneStore)         |    23 |     1 | low      |
| D82 | Fixed-width Tree tab padding can push tabs outside the clickable strip                              | src/react/stories/ExoticTrees.stories.tsx:113 (TabStrip)          |    24 |     1 | medium   |
| D83 | Snap Fill exposes a Snap to Panes control that cannot change snapping                               | src/react/stories/Floating.stories.tsx:353 (SnapFill)             |    24 |     1 | low      |
| D84 | Tearing a focused Photoshop tab loses keyboard focus                                                | src/react/stories/ExoticDesktop.stories.tsx:243 (FloatingTab)     |    25 |     1 | medium   |
