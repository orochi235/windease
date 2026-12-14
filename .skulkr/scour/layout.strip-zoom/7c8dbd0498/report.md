# layout.strip-zoom: saturation

Repeated blind reviews of the area `layout.strip-zoom` (4 files, 2167 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.69, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (12.6%). The next defect should cost about $0.19. `skulkr scour report layout.strip-zoom` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       18 |  18 |       18 |  18 |   0 |          – |      – |        – | $0.31 |    $0.02 |     2.6 |
|   2 | codex  |       20 |   4 |       22 |   6 |  16 |       22.6 |    0.6 |     2.5% | $0.51 |    $0.04 |     2.7 |
|   3 | codex  |       15 |   4 |       26 |  10 |   5 |       32.7 |    6.7 |    12.6% | $0.45 |    $0.05 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       26 |       32.7 |    6.7 |    12.6% |       – |
| all sources | Chao2     |         3 |       26 |        3.0 |    6.7 |    12.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                                                | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Stepping can resize a pane held by the collapse policy                                                                   | src/layout/strip.ts:270 (stepped)                                                    |     1 |     1 | medium   |
| D2  | A turned pane can draw across its siblings when its slot shrinks                                                         | src/layout/strip.ts:537 (placedRect)                                                 |     1 |     3 | medium   |
| D3  | Tilt and swell erase the placement's turn and collapse metadata                                                          | src/layout/warp.ts:255 (tilt), src/layout/warp.ts:382 (swell)                        |     1 |     3 | medium   |
| D4  | Dragging beside unlocked panes can partially resize a row and then throw on a locked pane                                | src/layout/strip.ts:1349 (dispatchAffordance), src/layout/strip.ts:671 (storeWrites) |     1 |     3 | high     |
| D5  | Warp supplies desktop drags with a screen-space origin and a layout-space delta                                          | src/layout/warp.ts:636 (warp)                                                        |     1 |     1 | medium   |
| D6  | Strip config checking flags crossAlign as an unknown key                                                                 | src/layout/strip.ts:1092 (stripStrategy.configSpec)                                  |     1 |     3 | low      |
| D7  | Overlap mode replaces a small positive gap with a negative gap                                                           | src/layout/strip.ts:938 (overlapSpacing)                                             |     1 |     2 | medium   |
| D8  | Overlap overflow can omit the protruding right edge of a wide pane                                                       | src/layout/strip.ts:1283 (layout)                                                    |     1 |     2 | medium   |
| D9  | A seam drag discards a scalar share on the perpendicular axis                                                            | src/layout/strip.ts:222 (withShare)                                                  |     1 |     3 | medium   |
| D10 | Warp leaves a drop preview's cursor in the outer coordinate space                                                        | src/layout/warp.ts:608 (warp compose)                                                |     1 |     3 | medium   |
| D11 | A stepped strip can shrink its last pane below its minimum and create overflow                                           | src/layout/strip.ts:278 (stepped)                                                    |     1 |     2 | medium   |
| D12 | A small shrink jumps an oversized scrolling pane straight to the viewport width                                          | src/layout/strip.ts:1394 (dispatchAffordance)                                        |     1 |     3 | medium   |
| D13 | Tilt can turn ordinary vertical scroll overflow into a hundreds-of-millions-pixel placement                              | src/layout/warp.ts:189 (scaleAt)                                                     |     1 |     3 | medium   |
| D14 | Tearing a tab into a warped desktop places it away from the drop point                                                   | src/layout/warp.ts:634 (warp)                                                        |     1 |     3 | medium   |
| D15 | Swell's resized pane edges and mapped seam can diverge                                                                   | src/layout/warp.ts:376 (swell)                                                       |     1 |     2 | medium   |
| D16 | A single horizontal nudge can lose the induced vertical part of a warped drag                                            | src/layout/warp.ts:512 (invertEvent)                                                 |     1 |     2 | low      |
| D17 | Warped sticky seams drift away from their panes when scrolled                                                            | src/layout/warp.ts:138 (mapResult)                                                   |     1 |     3 | medium   |
| D18 | Unplaced mode's default oversize clamp can still overflow on the first pane                                              | src/layout/strip.ts:1065 (placedOf), src/layout/strip.ts:435 (resolveRow)            |     1 |     3 | medium   |
| D19 | A stepped strip snaps from the raw pointer position, ignoring the off-center grab offset, so the seam jumps when grabbed | src/layout/strip.ts:1004 (steppedTarget)                                             |     2 |     1 | medium   |
| D20 | When extent capacity skips a pane, a collapsed child's slot is placed past the surviving siblings                        | src/layout/strip.ts:1261 (stripStrategy.layout)                                      |     2 |     1 | low      |
| D21 | Tilt maps a horizontal seam so it drifts away from its grab point during a drag                                          | src/layout/warp.ts:251 (tilt.apply)                                                  |     2 |     1 | medium   |
| D22 | The turns predicate's documentation says a half turn returns false, which contradicts its behavior                       | src/layout/turn.ts:24 (turns)                                                        |     2 |     1 | low      |
| D23 | The stepped strip's leftover remainder can grow a pane past its maximum size                                             | src/layout/strip.ts:270 (stepped)                                                    |     3 |     1 | medium   |
| D24 | Overlap mode leaves an unused band as wide as the configured gaps instead of filling the strip                           | src/layout/strip.ts:933 (overlapSpacing)                                             |     3 |     1 | medium   |
| D25 | In an empty, narrow strip, every reveal handle can land outside the viewport                                             | src/layout/strip.ts:625 (revealHandles)                                              |     3 |     1 | low      |
| D26 | Swell changes resize deltas even when pointer-driven layout is turned off                                                | src/layout/warp.ts:500 (invertEvent)                                                 |     3 |     1 | medium   |
