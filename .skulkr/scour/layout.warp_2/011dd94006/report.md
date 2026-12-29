# layout.warp_2: saturation

Repeated blind reviews of the area `layout.warp_2` (5 files, 1175 lines) at the frozen commit
`011dd94006`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr ledger report layout.warp_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        42 |       11 |       16.9 |    5.9 |    27.9% |       – |
| all sources | Chao2     |        42 |       11 |        5.0 |    5.9 |    27.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                  | where                                                    | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------|----------------------------------------------------------|------:|------:|----------|
| D1  | A channel rectangle starts moving with its pane when another channel references it      | src/layout/warp/map-result.ts:230 (mapResult)            |     1 |     5 | medium   |
| D2  | Adding tilt makes a swelled grid divider overshoot the pointer                          | src/layout/warp/swell.ts:287 (invertAffordance)          |     1 |     1 | medium   |
| D3  | Independent pane-attached channel rectangles can capture each other's unplaced channels | src/layout/warp/map-result.ts:243 (mapResult)            |     1 |     2 | low      |
| D4  | Swell drops the grab offset when a floating window is grabbed through hit padding       | src/layout/warp/swell.ts:102 (swelledOrigin)             |     1 |     4 | medium   |
| D5  | A swelled grid row divider lags the pointer in an empty column                          | src/layout/warp/swell.ts:297 (invertAffordance)          |     1 |     1 | medium   |
| D6  | A nested warp measures bury travel at the pane's starting depth                         | src/layout/warp/map-result.ts:63 (mapBuryTravel)         |     2 |     1 | medium   |
| D7  | A horizontal drag can send a tall tilted floating pane to another position              | src/layout/warp/tilt.ts:199 (tilt floating-grab inverse) |     2 |     2 | medium   |
| D8  | A swelled desktop edge loses the pointer offset during a single-axis resize             | src/layout/warp/swell.ts:252 (swell INVERT_PANE_EDGE)    |     3 |     1 | medium   |
| D9  | A second deformation can stack phantom frozen tracks into another row                   | src/layout/warp/map-result.ts:423 (mappedSticky)         |     4 |     1 | medium   |
| D10 | Tilted south resize changes the pointer's offset from the edge                          | src/layout/warp/tilt.ts:195 (tilt)                       |     4 |     2 | low      |
| D11 | Warp resize inversion uses the encoded edge after a desktop mirror flips it             | src/layout/warp/pass.ts:101 (desktopResizeEdge)          |     5 |     1 | medium   |
