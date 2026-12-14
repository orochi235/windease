# layout.strip: saturation

Repeated blind reviews of the area `layout.strip` (14 files, 1600 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (12.6%). The next defect should cost about $0.21. `skulkr scour report layout.strip` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |   9 |       10 |  10 |   0 |          – |      – |        – | $0.45 |    $0.04 |     2.7 |
|   2 | codex  |       13 |   5 |       17 |  11 |   6 |       22.0 |    5.0 |    22.9% | $0.50 |    $0.06 |     2.6 |
|   3 | codex  |       13 |   3 |       20 |   8 |   8 |       22.7 |    2.7 |    11.1% | $0.48 |    $0.07 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       32 |       37.6 |    5.6 |    12.6% |       – |
| all sources | Chao2     |         6 |       32 |        3.0 |    5.6 |    12.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                                                | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Stepping can resize a pane held by the collapse policy                                                                   | src/layout/strip.ts:270 (stepped)                                                    |     – |     0 | medium   |
| D2  | A turned pane can draw across its siblings when its slot shrinks                                                         | src/layout/strip.ts:537 (placedRect)                                                 |     – |     0 | medium   |
| D3  | Dragging beside unlocked panes can partially resize a row and then throw on a locked pane                                | src/layout/strip.ts:1349 (dispatchAffordance), src/layout/strip.ts:671 (storeWrites) |     1 |     1 | high     |
| D4  | Strip config checking flags crossAlign as an unknown key                                                                 | src/layout/strip.ts:1092 (stripStrategy.configSpec)                                  |     – |     0 | low      |
| D5  | Overlap mode replaces a small positive gap with a negative gap                                                           | src/layout/strip.ts:938 (overlapSpacing)                                             |     – |     0 | medium   |
| D6  | Overlap overflow can omit the protruding right edge of a wide pane                                                       | src/layout/strip.ts:1283 (layout)                                                    |     2 |     1 | medium   |
| D7  | A seam drag discards a scalar share on the perpendicular axis                                                            | src/layout/strip.ts:222 (withShare)                                                  |     – |     0 | medium   |
| D8  | A stepped strip can shrink its last pane below its minimum and create overflow                                           | src/layout/strip.ts:278 (stepped)                                                    |     – |     0 | medium   |
| D9  | A small shrink jumps an oversized scrolling pane straight to the viewport width                                          | src/layout/strip.ts:1394 (dispatchAffordance)                                        |     – |     0 | medium   |
| D10 | Unplaced mode's default oversize clamp can still overflow on the first pane                                              | src/layout/strip.ts:1065 (placedOf), src/layout/strip.ts:435 (resolveRow)            |     – |     0 | medium   |
| D11 | A stepped strip snaps from the raw pointer position, ignoring the off-center grab offset, so the seam jumps when grabbed | src/layout/strip.ts:1004 (steppedTarget)                                             |     – |     0 | medium   |
| D12 | When extent capacity skips a pane, a collapsed child's slot is placed past the surviving siblings                        | src/layout/strip.ts:1261 (stripStrategy.layout)                                      |     – |     0 | low      |
| D13 | The stepped strip's leftover remainder can grow a pane past its maximum size                                             | src/layout/strip.ts:270 (stepped)                                                    |     – |     0 | medium   |
| D14 | Overlap mode leaves an unused band as wide as the configured gaps instead of filling the strip                           | src/layout/strip.ts:933 (overlapSpacing)                                             |     – |     0 | medium   |
| D15 | In an empty, narrow strip, every reveal handle can land outside the viewport                                             | src/layout/strip.ts:625 (revealHandles)                                              |     2 |     2 | low      |
| D16 | A scroll seam can resize a pane past the maximum it advertises                                                           | src/layout/strip/bounds.ts:45 (rawBoundsFor)                                         |     1 |     3 | medium   |
| D17 | Dragging a stepped neighbor seam can move it the opposite way from the pointer                                           | src/layout/strip/drag/dispatch.ts:74 (dispatchStrip)                                 |     1 |     2 | medium   |
| D18 | A one-pixel drag can make an overlap seam jump to the viewport edge                                                      | src/layout/strip/drag/dispatch.ts:130 (dispatchStrip)                                |     1 |     1 | medium   |
| D19 | A pane's maximum size can arm the destruction of its neighbor                                                            | src/layout/strip/handles.ts:28 (buryFor)                                             |     1 |     2 | high     |
| D20 | Resizing panes can bring a withheld pane back into the same row                                                          | src/layout/strip/placed.ts:46 (placedOf)                                             |     1 |     2 | medium   |
| D21 | A stepped redistribute drag can store a size below the pane's minimum                                                    | src/layout/strip/drag/dispatch.ts:138 (dispatchStrip)                                |     1 |     3 | medium   |
| D22 | Shrinking a capped share in a roomy row leaves the pane at its cap                                                       | src/layout/strip/drag/stored.ts:71 (toStored)                                        |     1 |     3 | medium   |
| D23 | A locked pane can make a neighbor seam that looks enabled refuse every drag                                              | src/layout/strip/layout.ts:87 (layoutStrip)                                          |     1 |     2 | medium   |
| D24 | An end-justified stepped seam advertises a keyboard endpoint it cannot reach                                             | src/layout/strip/bounds.ts:114 (trailingBounds)                                      |     1 |     3 | medium   |
| D25 | Unplaced mode shrinks preferred-size panes that should be withheld instead of withholding them                           | src/layout/strip/placed.ts:46 (placedOf)                                             |     2 |     2 | medium   |
| D26 | Dragging outward at a hard limit converts an entire preferred-size row to fixed pixel sizes                              | src/layout/strip/drag/dispatch.ts:163 (dispatchStrip)                                |     2 |     1 | medium   |
| D27 | Fixed sizes and shares supplied through the deprecated LayoutItem.meta field are ignored by the strip                    | src/layout/strip/extent.ts:20 (explicitAxis)                                         |     2 |     2 | medium   |
| D28 | A zero-width pane cannot absorb space during a seam drag in a full end-justified row                                     | src/layout/strip/drag/travel.ts:30 (shareOut)                                        |     2 |     1 | medium   |
| D29 | A turned content-sized pane reserves its unrotated main-axis measurement                                                 | src/layout/strip/extent.ts:43 (requestedAxis)                                        |     2 |     2 | medium   |
| D30 | Stepping can pull a deliberately undersized pane up above its minimum                                                    | src/layout/strip/step.ts:24 (snapAxis)                                               |     3 |     1 | low      |
| D31 | An end-aligned seam can get stuck when the row fills exactly                                                             | src/layout/strip/row.ts:145 (resizesTrailing)                                        |     3 |     1 | medium   |
| D32 | One narrow pane can disable a custom overlap peek for wider panes                                                        | src/layout/strip/row.ts:197 (overlapSpacing)                                         |     3 |     1 | low      |
