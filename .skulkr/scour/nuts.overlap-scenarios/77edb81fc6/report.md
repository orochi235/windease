# nuts.overlap-scenarios: saturation

Repeated blind reviews of the area `nuts.overlap-scenarios` (16 files, 961 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: the next defect would cost about $0.53, over the limit of $0.42 (4× the $0.10 going rate). The next defect should cost about $0.53. `skulkr ledger report nuts.overlap-scenarios` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |   1 |       11 |  11 |   0 |          – |      – |        – | $0.36 |    $0.03 |     2.1 |
|   2 | codex  |        3 |   3 |       14 |  14 |   0 |       59.5 |   45.5 |    86.7% | $0.28 |    $0.05 |     2.5 |
|   3 | codex  |        5 |   2 |       16 |  13 |   3 |       34.8 |   18.8 |    55.6% | $0.27 |    $0.06 |     3.3 |
|   4 | codex  |        3 |   1 |       17 |  14 |   1 |       51.1 |   34.1 |    60.7% | $0.27 |    $0.07 |     4.6 |
|   5 | codex  |        3 |   1 |       18 |  14 |   2 |       57.2 |   39.2 |    52.3% | $0.24 |    $0.08 |     4.0 |
|   6 | codex  |        2 |   2 |       20 |  16 |   2 |       73.3 |   53.3 |    56.4% | $0.39 |    $0.09 |     2.0 |
|   7 | codex  |        1 |   0 |       20 |  15 |   3 |       52.1 |   32.1 |    50.2% | $0.34 |    $0.11 |     1.6 |
|   8 | codex  |        3 |   2 |       22 |  17 |   2 |       85.2 |   63.2 |    53.1% | $0.35 |    $0.11 |     1.4 |
|   9 | codex  |        3 |   0 |       22 |  15 |   4 |       47.0 |   25.0 |    41.4% | $0.35 |    $0.13 |     1.6 |
|  10 | codex  |        2 |   1 |       23 |  16 |   4 |       51.8 |   28.8 |    42.1% | $0.30 |    $0.14 |     1.2 |
|  11 | codex  |        1 |   0 |       23 |  16 |   4 |       52.1 |   29.1 |    41.2% | $0.31 |    $0.15 |     2.2 |
|  12 | codex  |        3 |   3 |       26 |  19 |   4 |       67.4 |   41.4 |    45.7% | $0.33 |    $0.15 |     2.0 |
|  13 | codex  |        1 |   1 |       27 |  20 |   4 |       73.2 |   46.2 |    47.2% | $0.36 |    $0.15 |     2.2 |
|  14 | codex  |        3 |   2 |       29 |  21 |   5 |       70.0 |   41.0 |    46.0% | $0.37 |    $0.16 |     3.1 |
|  15 | codex  |        2 |   1 |       30 |  21 |   6 |       64.3 |   34.3 |    43.9% | $0.36 |    $0.16 |     2.6 |
|  16 | codex  |        3 |   2 |       32 |  22 |   7 |       64.4 |   32.4 |    43.1% | $0.38 |    $0.16 |     2.4 |
|  17 | codex  |        3 |   2 |       34 |  24 |   6 |       79.2 |   45.2 |    44.8% | $0.36 |    $0.17 |     2.0 |
|  18 | codex  |        1 |   0 |       34 |  23 |   7 |       69.7 |   35.7 |    41.9% | $0.33 |    $0.17 |     1.9 |
|  19 | codex  |        2 |   0 |       34 |  23 |   6 |       75.8 |   41.8 |    40.6% | $0.30 |    $0.18 |     1.9 |
|  20 | codex  |        2 |   0 |       34 |  22 |   7 |       66.8 |   32.8 |    37.3% | $0.34 |    $0.19 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       11 |       16.3 |    5.3 |    26.7% |       – |
| all sources | Chao2     |        23 |       36 |       20.0 |    9.4 |    16.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                          | where                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Closing Chrome’s active last tab jumps to the first tab                                                         | src/nuts/overlap-scenarios.ts:547 (CHROME_150_TABS)                          |     1 |     1 | medium   |
| D2  | Photoshop drops a panel into a tab group without showing it                                                     | src/nuts/overlap-scenarios.ts:583 (PS_GROUP)                                 |     1 |     1 | medium   |
| D3  | The Amiga screen depth buttons are decorative                                                                   | src/nuts/overlap-scenarios.ts:343 (AMIGA_CSS)                                |     1 |     1 | medium   |
| D4  | Mac OS 9 WindowShade’s documented title-bar double-click does nothing                                           | src/nuts/overlap-scenarios.ts:119 (MACOS9_WINDOWSHADE)                       |     1 |     1 | low      |
| D5  | FancyZones silently ignores its configured corner restrictions and snap distance                                | src/nuts/overlap-scenarios.ts:692 (FANCYZONES)                               |     1 |     1 | low      |
| D6  | Windows 3.1 icons restore on the first click of the documented double-click                                     | src/nuts/overlap-scenarios.ts:228 (WIN31_ICONS)                              |     1 |     1 | low      |
| D7  | Several Windows 3.1 minimized icons start hidden under the initial windows, where they can't be reached         | src/nuts/overlap-scenarios.ts:255 (WIN31_ICONS)                              |     1 |     1 | medium   |
| D8  | The Mac OS 9 grow-box preset turns on resizing from every edge and corner instead of only the grow box          | src/nuts/overlap-scenarios.ts:135 (MACOS9_WINDOWSHADE)                       |     1 |     1 | low      |
| D9  | The Windows 3.1 icon shelf ignores its configured desktop inset                                                 | src/nuts/overlap-scenarios.ts:238 (WIN31_ICONS)                              |     1 |     1 | low      |
| D10 | The unplugged-monitor description leaves out the oversized-window case the scenario demonstrates                | src/nuts/overlap-scenarios.ts:455 (UNPLUGGED_MONITOR)                        |     – |     0 | low      |
| D11 | Chrome's tab that starts active sits outside the visible tab strip                                              | src/nuts/overlap-scenarios.ts:525 (CHROME_CSS)                               |     1 |     1 | low      |
| D12 | The twm icon manager wraps its entries horizontally                                                             | src/nuts/overlap-scenarios.ts:751 (TWM_ICON_MANAGER)                         |     – |     0 | low      |
| D13 | Mac OS 9's floating Application Switcher can fall behind an ordinary window                                     | src/nuts/overlap-scenarios/presets/macos9.ts:81 (MACOS9_WINDOWSHADE)         |     1 |     1 | low      |
| D14 | The cascade preset promises that all title bars remain visible after wrapping, which does not hold              | src/nuts/overlap-scenarios/presets/xp-cascade.ts:31 (CASCADE_200)            |     2 |     3 | low      |
| D15 | The twm preset advertises twelve iconified xterms but creates only eight                                        | src/nuts/overlap-scenarios/presets/twm.ts:35 (TWM_ICON_MANAGER)              |     2 |     4 | low      |
| D16 | The FancyZones preset describes a Shift gesture its demo does not implement                                     | src/nuts/overlap-scenarios/presets/fancyzones.ts:33 (FANCYZONES)             |     2 |     2 | low      |
| D17 | In the unplugged-monitor preset, the Xcode window covers the title bars of the recovered Mail and Slack windows | src/nuts/overlap-scenarios/presets/macos-unplugged.ts:46 (UNPLUGGED_MONITOR) |     3 |     1 | medium   |
| D18 | The FancyZones preset seeds both draggable windows in the same corner                                           | src/nuts/overlap-scenarios/presets/fancyzones.ts:54 (FANCYZONES)             |     3 |     2 | low      |
| D19 | The FancyZones preset omits the wider center column of its priority grid                                        | src/nuts/overlap-scenarios/presets/fancyzones.ts:40 (FANCYZONES)             |     4 |     1 | low      |
| D20 | The FancyZones preset shows three window controls that start a window drag instead of acting as controls        | src/nuts/overlap-scenarios/presets/fancyzones.ts:23 (WIN11_ZONES_CSS)        |     5 |     1 | low      |
| D21 | Fitted desktop presets let a drag strand windows offscreen                                                      | src/nuts/overlap-scenarios/presets/macos9.ts:57 (MACOS9_WINDOWSHADE)         |     6 |     2 | medium   |
| D22 | An ordinary window can cover the entire twm icon manager                                                        | src/nuts/overlap-scenarios/presets/twm.ts:45 (TWM_ICON_MANAGER)              |     6 |     6 | medium   |
| D23 | Raising the recovered Xcode window covers every other window on the laptop                                      | src/nuts/overlap-scenarios/presets/macos-unplugged.ts:36 (UNPLUGGED_MONITOR) |     8 |     2 | medium   |
| D24 | The zero-size floating fixture exercises only one corner                                                        | src/nuts/overlap-scenarios/pathological.ts:67 (FLOATING_PATHOLOGY)           |     8 |     1 | low      |
| D25 | Dragging one Explorer window shifts untouched windows in the XP cascade                                         | src/nuts/overlap-scenarios/presets/xp-cascade.ts:45 (CASCADE_200)            |    10 |     1 | medium   |
| D26 | The collapsed desktop fixture masks loss of overflow from cascaded windows                                      | src/nuts/overlap-scenarios/pathological.ts:35 (DESKTOP_PATHOLOGY)            |    12 |     1 | low      |
| D27 | The XP cascade restarts early when an unsaved window is added                                                   | src/nuts/overlap-scenarios/presets/xp-cascade.ts:56 (CASCADE_200)            |    12 |     4 | low      |
| D28 | The twm preset describes a complete window list but lists only minimized windows                                | src/nuts/overlap-scenarios/presets/twm.ts:37 (TWM_ICON_MANAGER)              |    12 |     2 | low      |
| D29 | Chrome's active tab opens outside the visible frame on narrow screens                                           | src/nuts/overlap-scenarios/presets/chrome.ts:5 (CHROME_CSS)                  |    13 |     1 | medium   |
| D30 | The overlap strategy registry returns inherited properties for unknown strategy IDs                             | src/nuts/overlap-scenarios/strategies.ts:10 (OVERLAP_STRATEGIES)             |    14 |     4 | low      |
| D31 | Windows 3.1 minimized applications render as text without their icon artwork                                    | src/nuts/overlap-scenarios/presets/win31.ts:51 (WIN31_CSS)                   |    14 |     1 | low      |
| D32 | The XP preset bypasses viewport-aware cascade wrapping for all 200 windows                                      | src/nuts/overlap-scenarios/presets/xp-cascade.ts:56 (CASCADE_200)            |    15 |     2 | low      |
| D33 | The Figma canvas preset offers scrolling but no canvas zoom                                                     | src/nuts/overlap-scenarios/presets/figma.ts:22 (FIGMA_CANVAS)                |    16 |     1 | low      |
| D34 | The twm preset's visible minimize boxes extend into the window resize handles                                   | src/nuts/overlap-scenarios/presets/twm.ts:53 (TWM_ICON_MANAGER)              |    16 |     1 | medium   |
| D35 | The overlap strategy registry accepts state that its strategies cannot read                                     | src/nuts/overlap-scenarios/strategies.ts:10 (OVERLAP_STRATEGIES)             |    17 |     1 | low      |
| D36 | The 150-tab Chrome preset hides the labels users need to identify inactive tabs                                 | src/nuts/overlap-scenarios/presets/chrome.ts:4 (CHROME_CSS)                  |    17 |     2 | medium   |
