# layout.warp_2: saturation

Repeated blind reviews of the area `layout.warp_2` (5 files, 1175 lines) at the frozen commit
`011dd94006`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: D24 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.39. `skulkr ledger report layout.warp_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.44 |    $0.09 |     3.4 |
|   2 | codex  |        4 |   2 |        7 |   5 |   2 |       10.1 |    3.1 |    30.9% | $0.48 |    $0.13 |     2.9 |
|   3 | codex  |        3 |   1 |        8 |   5 |   2 |       12.2 |    4.2 |    29.8% | $0.36 |    $0.16 |     1.8 |
|   4 | codex  |        5 |   2 |       10 |   6 |   2 |       16.8 |    6.8 |    28.9% | $0.39 |    $0.17 |     2.4 |
|   5 | codex  |        4 |   1 |       11 |   6 |   3 |       15.8 |    4.8 |    22.9% | $0.33 |    $0.18 |     1.7 |
|   6 | codex  |        3 |   3 |       14 |   9 |   3 |       25.3 |   11.3 |    33.1% | $0.38 |    $0.17 |     2.7 |
|   7 | codex  |        3 |   1 |       15 |   8 |   5 |       20.5 |    5.5 |    24.5% | $0.43 |    $0.19 |     3.6 |
|   8 | codex  |        5 |   4 |       19 |  12 |   4 |       34.8 |   15.8 |    34.2% | $0.59 |    $0.18 |     4.3 |
|   9 | codex  |        3 |   1 |       20 |  12 |   5 |       32.8 |   12.8 |    31.1% | $0.42 |    $0.19 |     3.4 |
|  10 | codex  |        2 |   1 |       21 |  12 |   6 |       31.8 |   10.8 |    29.2% | $0.45 |    $0.20 |     2.9 |
|  11 | codex  |        2 |   1 |       22 |  13 |   6 |       34.8 |   12.8 |    30.5% | $0.55 |    $0.22 |     3.2 |
|  12 | codex  |        3 |   3 |       25 |  16 |   6 |       44.6 |   19.6 |    35.7% | $0.38 |    $0.21 |     2.2 |
|  13 | codex  |        3 |   2 |       27 |  17 |   7 |       46.1 |   19.1 |    35.4% | $0.54 |    $0.21 |     3.5 |
|  14 | codex  |        4 |   4 |       31 |  21 |   7 |       60.3 |   29.3 |    40.8% | $0.56 |    $0.20 |     3.4 |
|  15 | codex  |        4 |   3 |       34 |  23 |   8 |       64.9 |   30.9 |    41.3% | $0.58 |    $0.20 |     3.3 |
|  16 | codex  |        3 |   1 |       35 |  23 |   8 |       66.0 |   31.0 |    39.3% | $0.50 |    $0.21 |     2.6 |
|  17 | codex  |        3 |   0 |       35 |  20 |  11 |       52.1 |   17.1 |    31.7% | $0.46 |    $0.22 |     2.6 |
|  18 | codex  |        4 |   1 |       36 |  20 |  11 |       53.2 |   17.2 |    29.8% | $0.42 |    $0.23 |     2.3 |
|  19 | codex  |        3 |   1 |       37 |  20 |  12 |       52.8 |   15.8 |    28.4% | $0.42 |    $0.23 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         8 |       15 |       18.6 |    3.6 |    20.8% |       – |
| all sources | Chao2     |        56 |       37 |       19.0 |   16.4 |    29.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                        | where                                                                                    | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A channel rectangle starts moving with its pane when another channel references it            | src/layout/warp/map-result.ts:230 (mapResult)                                            |     1 |     5 | medium   |
| D2  | Adding tilt makes a swelled grid divider overshoot the pointer                                | src/layout/warp/swell.ts:287 (invertAffordance)                                          |     1 |     1 | medium   |
| D3  | Independent pane-attached channel rectangles can capture each other's unplaced channels       | src/layout/warp/map-result.ts:243 (mapResult)                                            |     1 |     2 | low      |
| D4  | Swell drops the grab offset when a floating window is grabbed through hit padding             | src/layout/warp/swell.ts:102 (swelledOrigin)                                             |     1 |     4 | medium   |
| D5  | A swelled grid row divider lags the pointer in an empty column                                | src/layout/warp/swell.ts:297 (invertAffordance)                                          |     1 |     1 | medium   |
| D6  | A nested warp measures bury travel at the pane's starting depth                               | src/layout/warp/map-result.ts:63 (mapBuryTravel)                                         |     2 |     1 | medium   |
| D7  | A horizontal drag can send a tall tilted floating pane to another position                    | src/layout/warp/tilt.ts:199 (tilt floating-grab inverse)                                 |     2 |     2 | medium   |
| D8  | A swelled desktop edge loses the pointer offset during a single-axis resize                   | src/layout/warp/swell.ts:252 (swell INVERT_PANE_EDGE)                                    |     3 |     1 | medium   |
| D9  | A second deformation can stack phantom frozen tracks into another row                         | src/layout/warp/map-result.ts:423 (mappedSticky)                                         |     4 |     1 | medium   |
| D10 | Tilted south resize changes the pointer's offset from the edge                                | src/layout/warp/tilt.ts:195 (tilt)                                                       |     4 |     2 | low      |
| D11 | Warp resize inversion uses the encoded edge after a desktop mirror flips it                   | src/layout/warp/pass.ts:101 (desktopResizeEdge)                                          |     5 |     1 | medium   |
| D12 | Tilt projects pane-attached channel rectangles at a separate depth from their pane            | src/layout/warp/tilt.ts:192 (tilt.apply)                                                 |     6 |     1 | medium   |
| D13 | Hovering a warped resizable strip computes every seam's lazy bounds                           | src/layout/warp/map-result.ts:64 (mapBuryTravel and warpSeam)                            |     6 |     5 | medium   |
| D14 | A frozen grid heading disables perspective depth for unrelated cells                          | src/layout/warp/tilt.ts:191 (tilt.apply)                                                 |     6 |     2 | medium   |
| D15 | A tilted column grip can follow a body cell across a frozen heading                           | src/layout/warp/map-result.ts:211 (mapResult, gridBandOwner and bandAt)                  |     7 |     1 | medium   |
| D16 | Tilt inverts a gapped grid row divider at the wrong depth                                     | src/layout/warp/tilt.ts:269 (invertAffordance)                                           |     8 |     2 | medium   |
| D17 | Swell uses the old gap width when dragging a split grid column divider                        | src/layout/warp/swell.ts:317 (invertAffordance)                                          |     8 |     2 | medium   |
| D18 | Swell replaces the grid divider control on the first touch movement                           | src/layout/warp/swell.ts:156 (swell), src/layout/warp/map-result.ts:543 (splitGridSeams) |     8 |     1 | medium   |
| D19 | Tilt draws a hidden pane's reveal handle on the wrong side of its slot                        | src/layout/warp/map-result.ts:156 (mapResult)                                            |     8 |     1 | low      |
| D20 | Tilted column-divider bands extend into neighboring rows when grid tracks overlap             | src/layout/warp/map-result.ts:208 (mapResult / bandAt)                                   |     9 |     1 | low      |
| D21 | A pass channel can overwrite a transformed rectangle coordinate                               | src/layout/warp/map-result.ts:278 (mapResult)                                            |    10 |     1 | medium   |
| D22 | A centered grid's swelled row divider overshoots the pointer                                  | src/layout/warp/swell.ts:329 (invertAffordance)                                          |    11 |     1 | medium   |
| D23 | Reordering explicitly placed grid cells can move a tilted column divider                      | src/layout/warp/map-result.ts:351 (gridBandOwner)                                        |    12 |     2 | medium   |
| D24 | A warped reveal handle can freeze apart from the pane that carries it                         | src/layout/warp/map-result.ts:187 (mapResult)                                            |    12 |     5 | medium   |
| D25 | Equal pane-attached channel rectangles can send a hidden child's header to the wrong pane     | src/layout/warp/map-result.ts:288 (mapResult)                                            |    12 |     2 | low      |
| D26 | A locked desktop corner can resize the free edge when the pointer moves along the locked axis | src/layout/warp/swell.ts:279 (INVERT_PANE_EDGE)                                          |    13 |     2 | medium   |
| D27 | A swelled grid divider can leave part of the larger bordering cell without a handle           | src/layout/warp/map-result.ts:243 (mapResult)                                            |    13 |     1 | medium   |
| D28 | Swell leaves the stack tab band unscaled along a collapsed body axis                          | src/layout/warp/map-result.ts:72 (rectInFrame)                                           |    14 |     2 | medium   |
| D29 | Tilt inverts a tall custom vertical grip at the wrong depth                                   | src/layout/warp/tilt.ts:275 (tilt.invertAffordance)                                      |    14 |     1 | medium   |
| D30 | Swell can turn a one-pixel desktop drag into a large jump                                     | src/layout/warp/swell.ts:240 (swell translation inverse)                                 |    14 |     1 | medium   |
| D31 | Tilt pushes adjacent frozen columns apart before scrolling                                    | src/layout/warp/map-result.ts:443 (stickyShift)                                          |    14 |     1 | medium   |
| D32 | A warped grid divider loses most of an empty row's hit region when rows overlap               | src/layout/warp/map-result.ts:236 (mapResult, bandAt)                                    |    15 |     3 | medium   |
| D33 | Swell computes the free corner resize axis using a width the desktop clamps away              | src/layout/warp/swell.ts:295 (INVERT_PANE_EDGE)                                          |    15 |     2 | medium   |
| D34 | Tilt lets a height limit pull a corner sideways during a vertical drag                        | src/layout/warp/tilt.ts:241 (INVERT_PANE_EDGE)                                           |    15 |     2 | medium   |
| D35 | A headless desktop drag without grabRatio can move opposite the pointer under swell           | src/layout/warp/swell.ts:240 (INVERT_TRANSLATION)                                        |    16 |     1 | medium   |
| D36 | Nonlinear inversion uses the visible slice midpoint instead of the shared divider position    | src/layout/warp/swell.ts:321 (invertAffordance)                                          |    18 |     1 | low      |
| D37 | Reordering coincident frozen tracks changes the offset of the next frozen track               | src/layout/warp/map-result.ts:515 (mappedSticky)                                         |    19 |     1 | low      |
