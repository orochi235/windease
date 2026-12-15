# layout.strip-zoom: saturation

Repeated blind reviews of the area `layout.strip-zoom` (4 files, 2167 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.2%). The next defect should cost about $0.20. `skulkr scour report layout.strip-zoom` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       18 |  18 |       18 |  18 |   0 |          – |      – |        – | $0.31 |    $0.02 |     2.6 |
|   2 | codex  |       20 |   4 |       22 |   6 |  16 |       22.6 |    0.6 |     2.5% | $0.51 |    $0.04 |     2.7 |
|   3 | codex  |       15 |   4 |       26 |  10 |   5 |       32.7 |    6.7 |    12.6% | $0.45 |    $0.05 |     2.1 |
|   4 | codex  |       14 |  11 |       37 |  21 |   4 |       78.3 |   41.3 |    27.8% | $0.57 |    $0.05 |     3.2 |
|   5 | codex  |        9 |   3 |       40 |  19 |   9 |       56.0 |   16.0 |    20.2% | $0.50 |    $0.06 |     2.5 |
|   6 | codex  |        7 |   5 |       45 |  24 |   9 |       71.7 |   26.7 |    25.1% | $0.44 |    $0.06 |     2.0 |
|   7 | codex  |        4 |   0 |       45 |  21 |  12 |       60.8 |   15.8 |    20.3% | $0.40 |    $0.07 |     1.5 |
|   8 | codex  |        5 |   1 |       46 |  22 |  10 |       67.2 |   21.2 |    21.2% | $0.42 |    $0.08 |     1.8 |
|   9 | codex  |        5 |   1 |       47 |  21 |  12 |       63.3 |   16.3 |    18.9% | $0.45 |    $0.09 |     2.0 |
|  10 | codex  |        7 |   6 |       53 |  27 |  12 |       80.3 |   27.3 |    23.6% | $0.41 |    $0.08 |     2.3 |
|  11 | codex  |        6 |   2 |       55 |  26 |  15 |       75.5 |   20.5 |    21.2% | $0.40 |    $0.09 |     2.1 |
|  12 | codex  |        7 |   4 |       59 |  29 |  15 |       84.7 |   25.7 |    22.7% | $0.43 |    $0.09 |     2.7 |
|  13 | codex  |        6 |   2 |       61 |  30 |  14 |       90.7 |   29.7 |    22.6% | $0.36 |    $0.09 |     1.8 |
|  14 | codex  |        6 |   3 |       64 |  33 |  13 |      102.9 |   38.9 |    24.1% | $0.42 |    $0.09 |     2.9 |
|  15 | codex  |        5 |   0 |       64 |  31 |  14 |       96.0 |   32.0 |    21.7% | $0.38 |    $0.10 |     1.9 |
|  16 | codex  |        6 |   2 |       66 |  31 |  16 |       94.2 |   28.2 |    20.7% | $0.40 |    $0.10 |     2.3 |
|  17 | codex  |        6 |   2 |       68 |  32 |  16 |       98.1 |   30.1 |    20.6% | $0.43 |    $0.11 |     2.6 |
|  18 | codex  |        5 |   0 |       68 |  29 |  19 |       88.9 |   20.9 |    17.8% | $0.51 |    $0.11 |     3.1 |
|  19 | codex  |        7 |   4 |       72 |  33 |  18 |      100.7 |   28.7 |    19.7% | $0.48 |    $0.11 |     3.6 |
|  20 | codex  |        6 |   1 |       73 |  32 |  20 |       97.3 |   24.3 |    18.3% | $0.49 |    $0.12 |     3.0 |
|  21 | codex  |        7 |   2 |       75 |  33 |  20 |      100.9 |   25.9 |    18.2% | $0.49 |    $0.12 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       11 |       16.0 |    5.0 |    25.7% |       – |
| all sources | Chao2     |        21 |       75 |       21.0 |   25.9 |    18.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                                                | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Stepping can resize a pane held by the collapse policy                                                                   | src/layout/strip.ts:270 (stepped)                                                    |     1 |     1 | medium   |
| D2  | A turned pane can draw across its siblings when its slot shrinks                                                         | src/layout/strip.ts:537 (placedRect)                                                 |     1 |     3 | medium   |
| D3  | Tilt and swell erase the placement's turn and collapse metadata                                                          | src/layout/warp.ts:255 (tilt), src/layout/warp.ts:382 (swell)                        |     1 |     3 | medium   |
| D4  | Dragging beside unlocked panes can partially resize a row and then throw on a locked pane                                | src/layout/strip.ts:1349 (dispatchAffordance), src/layout/strip.ts:671 (storeWrites) |     1 |     5 | high     |
| D5  | Warp supplies desktop drags with a screen-space origin and a layout-space delta                                          | src/layout/warp.ts:636 (warp)                                                        |     1 |     2 | medium   |
| D6  | Strip config checking flags crossAlign as an unknown key                                                                 | src/layout/strip.ts:1092 (stripStrategy.configSpec)                                  |     1 |     3 | low      |
| D7  | Overlap mode replaces a small positive gap with a negative gap                                                           | src/layout/strip.ts:938 (overlapSpacing)                                             |     1 |     2 | medium   |
| D8  | Overlap overflow can omit the protruding right edge of a wide pane                                                       | src/layout/strip.ts:1283 (layout)                                                    |     1 |     2 | medium   |
| D9  | A seam drag discards a scalar share on the perpendicular axis                                                            | src/layout/strip.ts:222 (withShare)                                                  |     1 |     3 | medium   |
| D10 | Warp leaves a drop preview's cursor in the outer coordinate space                                                        | src/layout/warp.ts:608 (warp compose)                                                |     1 |     3 | medium   |
| D11 | A stepped strip can shrink its last pane below its minimum and create overflow                                           | src/layout/strip.ts:278 (stepped)                                                    |     1 |     2 | medium   |
| D12 | A small shrink jumps an oversized scrolling pane straight to the viewport width                                          | src/layout/strip.ts:1394 (dispatchAffordance)                                        |     1 |     3 | medium   |
| D13 | Tilt can turn ordinary vertical scroll overflow into a hundreds-of-millions-pixel placement                              | src/layout/warp.ts:189 (scaleAt)                                                     |     1 |     3 | medium   |
| D14 | Tearing a tab into a warped desktop places it away from the drop point                                                   | src/layout/warp.ts:634 (warp)                                                        |     1 |    18 | medium   |
| D15 | Swell's resized pane edges and mapped seam can diverge                                                                   | src/layout/warp.ts:376 (swell)                                                       |     1 |     3 | medium   |
| D16 | A single horizontal nudge can lose the induced vertical part of a warped drag                                            | src/layout/warp.ts:512 (invertEvent)                                                 |     1 |     2 | low      |
| D17 | Warped sticky seams drift away from their panes when scrolled                                                            | src/layout/warp.ts:138 (mapResult)                                                   |     1 |     8 | medium   |
| D18 | Unplaced mode's default oversize clamp can still overflow on the first pane                                              | src/layout/strip.ts:1065 (placedOf), src/layout/strip.ts:435 (resolveRow)            |     1 |     3 | medium   |
| D19 | A stepped strip snaps from the raw pointer position, ignoring the off-center grab offset, so the seam jumps when grabbed | src/layout/strip.ts:1004 (steppedTarget)                                             |     2 |     1 | medium   |
| D20 | When extent capacity skips a pane, a collapsed child's slot is placed past the surviving siblings                        | src/layout/strip.ts:1261 (stripStrategy.layout)                                      |     2 |     1 | low      |
| D21 | Tilt maps a horizontal seam so it drifts away from its grab point during a drag                                          | src/layout/warp.ts:251 (tilt.apply)                                                  |     2 |     1 | medium   |
| D22 | The turns predicate's documentation says a half turn returns false, which contradicts its behavior                       | src/layout/turn.ts:24 (turns)                                                        |     2 |     1 | low      |
| D23 | The stepped strip's leftover remainder can grow a pane past its maximum size                                             | src/layout/strip.ts:270 (stepped)                                                    |     3 |     1 | medium   |
| D24 | Overlap mode leaves an unused band as wide as the configured gaps instead of filling the strip                           | src/layout/strip.ts:933 (overlapSpacing)                                             |     3 |     1 | medium   |
| D25 | In an empty, narrow strip, every reveal handle can land outside the viewport                                             | src/layout/strip.ts:625 (revealHandles)                                              |     3 |     2 | medium   |
| D26 | Swell changes resize deltas even when pointer-driven layout is turned off                                                | src/layout/warp.ts:500 (invertEvent)                                                 |     3 |     1 | medium   |
| D27 | An unplaced fixed pane makes preferred-size siblings squeeze in unplaced mode                                            | src/layout/strip.ts:1094 (placedOf)                                                  |     4 |     2 | medium   |
| D28 | Scroll seam bounds leave out the pane's current size and its allowed growth                                              | src/layout/strip.ts:357 (rawBoundsFor)                                               |     4 |     2 | medium   |
| D29 | Growing a pane in a full end-aligned strip can leave its seam where it was                                               | src/layout/strip.ts:1489 (stripStrategy.dispatchAffordance)                          |     4 |     1 | medium   |
| D30 | A stepped neighbor seam can move opposite the pointer when the pane is at its maximum                                    | src/layout/strip.ts:1372 (stripStrategy.dispatchAffordance)                          |     4 |     1 | medium   |
| D31 | A stepped redistribute drag can store a width below the pane's minimum                                                   | src/layout/strip.ts:1438 (stripStrategy.dispatchAffordance)                          |     4 |     1 | medium   |
| D32 | Tilt shrinks a turned pane's slot while its drawing keeps the old size                                                   | src/layout/warp.ts:307 (tilt.apply)                                                  |     4 |     2 | medium   |
| D33 | Hit-testing on a tilted grid's cells disagrees with the rectangles it draws                                              | src/layout/warp.ts:770 (warp)                                                        |     4 |     3 | medium   |
| D34 | Tilt can leave a scrollbar even after every pane fits in the warped viewport                                             | src/layout/warp.ts:628 (withDeformedOverflow)                                        |     4 |     2 | medium   |
| D35 | Nested warps invert drags using a hover pointer in the wrong coordinate space                                            | src/layout/warp.ts:596 (invertEvent)                                                 |     4 |     2 | medium   |
| D36 | A stepped sticky seam jumps by the scroll offset on the first drag                                                       | src/layout/strip.ts:1035 (steppedTarget)                                             |     4 |     1 | medium   |
| D37 | Content measurement reserves the unturned extent for a turned pane                                                       | src/layout/strip.ts:190 (naturalAxis)                                                |     4 |     1 | medium   |
| D38 | A resize can store a new share without moving a capped pane                                                              | src/layout/strip.ts:741 (toStored)                                                   |     5 |     1 | medium   |
| D39 | A turned pane jumps to full cross-axis size at the end of an animation to zero                                           | src/layout/strip.ts:541 (crossOf)                                                    |     5 |     1 | medium   |
| D40 | A quarter-turned card can be withheld when it exactly fits                                                               | src/layout/turn.ts:21 (turnedExtent)                                                 |     5 |     1 | medium   |
| D41 | Swell enlarges a turned pane's footprint but draws its turned content at the original size                               | src/layout/warp.ts:458 (swell)                                                       |     6 |     4 | medium   |
| D42 | Swell's coordinate inverse maps a drop point into the wrong grid row                                                     | src/layout/warp.ts:475 (swell)                                                       |     6 |     2 | medium   |
| D43 | A swell with no active pointer still changes the clipped desktop overflow                                                | src/layout/warp.ts:748 (warp.compose)                                                |     6 |     2 | medium   |
| D44 | Tilt projects window resize handles away from the window edges they belong to                                            | src/layout/warp.ts:141 (mapResult)                                                   |     6 |     3 | medium   |
| D45 | Tilt replaces the desktop's always-on-top stacking order                                                                 | src/layout/warp.ts:315 (tilt.apply)                                                  |     6 |     1 | medium   |
| D46 | Cell hit-testing applies swell even when the rendered grid had no hover pointer, so hits disagree with the drawn cells   | src/layout/warp.ts:848 (warp)                                                        |     8 |     2 | medium   |
| D47 | Tilt draws a strip's resize seam away from the pane edge it resizes                                                      | src/layout/warp.ts:309 (tilt.apply)                                                  |     9 |     1 | medium   |
| D48 | Moving the pointer gives a clipped desktop a scroll extent it should not have                                            | src/layout/warp.ts:671 (withDeformedOverflow)                                        |    10 |     4 | medium   |
| D49 | Swell can move the child under the cursor away from the cursor                                                           | src/layout/warp.ts:476 (swell)                                                       |    10 |     3 | medium   |
| D50 | A tilted grid draws its column resize handles away from the track edges                                                  | src/layout/warp.ts:169 (mapResult)                                                   |    10 |     3 | medium   |
| D51 | Tilt makes stacked tab bars overlap each other and disagree with their header band                                       | src/layout/warp.ts:186 (mapResult)                                                   |    10 |     1 | medium   |
| D52 | With nested warps, a tilt meant only for the viewport changes swell's scroll extent                                      | src/layout/warp.ts:788 (warp)                                                        |    10 |     9 | medium   |
| D53 | Under swell, a mirrored sticky pane's seam loses its trailing-edge anchor                                                | src/layout/warp.ts:181 (mapResult)                                                   |    10 |     2 | medium   |
| D54 | Where warped grid cells overlap, hit-testing picks the cell behind the one React draws on top                            | src/layout/warp.ts:861 (pointOnCell)                                                 |    11 |     1 | medium   |
| D55 | Zooming a strip pane clears the rotation it is drawn with                                                                | src/layout/zoom.ts:19 (zoomLayout)                                                   |    11 |     1 | medium   |
| D56 | A lifted grid's hit-test accepts a drop in the gap just above a drawn cell                                               | src/layout/warp.ts:863 (warp, pointOnCell)                                           |    12 |     1 | medium   |
| D57 | Under tilt, a vertical resize seam moves farther than the pointer because invertPoint maps it wrongly                    | src/layout/warp.ts:604 (invertPoint)                                                 |    12 |     1 | medium   |
| D58 | Swell stops moving reveal handles once the last visible pane is hidden                                                   | src/layout/warp.ts:466 (swell.apply)                                                 |    12 |     1 | low      |
| D59 | Editing the source pass array after construction bypasses warp's composition checks                                      | src/layout/warp.ts:768 (warp, compose)                                               |    12 |     1 | low      |
| D60 | A warped sticky grid seam stays at its old inset when the frozen track grows                                             | src/layout/warp.ts:173 (mapResult)                                                   |    13 |     1 | medium   |
| D61 | After swell, a frozen cell that spans columns pushes the next frozen column too far                                      | src/layout/warp.ts:212 (mappedSticky)                                                |    13 |     2 | medium   |
| D62 | A tilted grid's divider is drawn through a pane that spans two rows instead of stopping at its edge                      | src/layout/warp.ts:304 (splitGridSeams)                                              |    14 |     1 | medium   |
| D63 | Resizing a swelled column divider moves the divider past the pointer                                                     | src/layout/warp.ts:606 (swell, invertAffordance)                                     |    14 |     2 | medium   |
| D64 | When a vertical swell is nested inside a tilt, the outer tilt maps divider bands from before the swell ran               | src/layout/warp.ts:152 (mapResult)                                                   |    14 |     3 | medium   |
| D65 | Swell maps a grid resize handle away from the divider it controls                                                        | src/layout/warp.ts:177 (mapResult)                                                   |    16 |     2 | medium   |
| D66 | Under tilt, a purely vertical title-bar drag moves the desktop window sideways                                           | src/layout/warp.ts:450 (tilt.invertAffordance)                                       |    16 |     1 | medium   |
| D67 | Under tilt, resizing a desktop window from a corner moves the window edge farther than the pointer                       | src/layout/warp.ts:507 (tilt.invertAffordance)                                       |    17 |     5 | medium   |
| D68 | Under swell, dragging a desktop window by its title bar lets the window fall behind the pointer                          | src/layout/warp.ts:665 (swell.invertAffordance)                                      |    17 |     2 | medium   |
| D69 | Warping a zoomed strip drops the visibility filter that focus relies on                                                  | src/layout/warp.ts:1078 (warp)                                                       |    19 |     3 | medium   |
| D70 | Under tilt, a vertical drag on a desktop window's resize corner slides the window sideways                               | src/layout/warp.ts:513 (tilt.invertAffordance)                                       |    19 |     1 | medium   |
| D71 | Under swell, a strip divider falls behind the pointer during a drag that starts under the pointer                        | src/layout/warp.ts:898 (invertEvent)                                                 |    19 |     2 | medium   |
| D72 | A tilted seam can reach and pass its bury threshold without the bury arming                                              | src/layout/warp.ts:152 (mapResult)                                                   |    19 |     1 | medium   |
| D73 | Warping a custom strategy that has no config checking reports that strategy's valid options as unknown keys              | src/layout/warp.ts:983 (warp)                                                        |    20 |     1 | low      |
| D74 | Swell makes a stack's reserved header band overlap the stack's body                                                      | src/layout/warp.ts:225 (mapResult)                                                   |    21 |     1 | medium   |
| D75 | Pulling a tilted window just above the desktop makes unproject send it thousands of pixels away                          | src/layout/warp.ts:435 (unproject)                                                   |    21 |     1 | medium   |
