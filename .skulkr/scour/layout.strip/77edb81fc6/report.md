# layout.strip: saturation

Repeated blind reviews of the area `layout.strip` (14 files, 1600 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.3%). The next defect should cost about $0.16. `skulkr scour report layout.strip` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |   9 |       10 |  10 |   0 |          – |      – |        – | $0.45 |    $0.04 |     2.7 |
|   2 | codex  |       13 |   5 |       17 |  11 |   6 |       22.0 |    5.0 |    22.9% | $0.50 |    $0.06 |     2.6 |
|   3 | codex  |       13 |   3 |       20 |   8 |   8 |       22.7 |    2.7 |    11.1% | $0.48 |    $0.07 |     2.8 |
|   4 | codex  |       13 |  12 |       32 |  20 |   7 |       53.4 |   21.4 |    33.1% | $0.56 |    $0.06 |     3.0 |
|   5 | codex  |       12 |   4 |       37 |  20 |  11 |       51.5 |   14.5 |    25.7% | $0.50 |    $0.07 |     2.5 |
|   6 | codex  |       10 |   2 |       39 |  17 |  13 |       48.3 |    9.3 |    18.3% | $0.49 |    $0.08 |     2.6 |
|   7 | codex  |        9 |   4 |       43 |  19 |  14 |       54.1 |   11.1 |    19.1% | $0.53 |    $0.08 |     3.2 |
|   8 | codex  |        5 |   1 |       45 |  19 |  15 |       55.5 |   10.5 |    18.2% | $0.43 |    $0.09 |     2.7 |
|   9 | codex  |        9 |   3 |       49 |  21 |  15 |       62.1 |   13.1 |    19.0% | $0.48 |    $0.09 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       16 |       22.7 |    6.7 |    29.0% |       – |
| all sources | Chao2     |        12 |       63 |        9.0 |   19.4 |    18.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Stepping can resize a pane held by the collapse policy                                                                                         | src/layout/strip.ts:270 (stepped)                                                    |     – |     0 | medium   |
| D2  | A turned pane can draw across its siblings when its slot shrinks                                                                               | src/layout/strip.ts:537 (placedRect)                                                 |     – |     0 | medium   |
| D3  | Dragging beside unlocked panes can partially resize a row and then throw on a locked pane                                                      | src/layout/strip.ts:1349 (dispatchAffordance), src/layout/strip.ts:671 (storeWrites) |     1 |     1 | high     |
| D4  | Strip config checking flags crossAlign as an unknown key                                                                                       | src/layout/strip.ts:1092 (stripStrategy.configSpec)                                  |     – |     0 | low      |
| D5  | Overlap mode replaces a small positive gap with a negative gap                                                                                 | src/layout/strip.ts:938 (overlapSpacing)                                             |     – |     0 | medium   |
| D6  | Overlap overflow can omit the protruding right edge of a wide pane                                                                             | src/layout/strip.ts:1283 (layout)                                                    |     2 |     1 | medium   |
| D7  | A seam drag discards a scalar share on the perpendicular axis                                                                                  | src/layout/strip.ts:222 (withShare)                                                  |     – |     0 | medium   |
| D8  | A stepped strip can shrink its last pane below its minimum and create overflow                                                                 | src/layout/strip.ts:278 (stepped)                                                    |     – |     0 | medium   |
| D9  | A small shrink jumps an oversized scrolling pane straight to the viewport width                                                                | src/layout/strip.ts:1394 (dispatchAffordance)                                        |     – |     0 | medium   |
| D10 | Unplaced mode's default oversize clamp can still overflow on the first pane                                                                    | src/layout/strip.ts:1065 (placedOf), src/layout/strip.ts:435 (resolveRow)            |     – |     0 | medium   |
| D11 | A stepped strip snaps from the raw pointer position, ignoring the off-center grab offset, so the seam jumps when grabbed                       | src/layout/strip.ts:1004 (steppedTarget)                                             |     – |     0 | medium   |
| D12 | When extent capacity skips a pane, a collapsed child's slot is placed past the surviving siblings                                              | src/layout/strip.ts:1261 (stripStrategy.layout)                                      |     – |     0 | low      |
| D13 | The stepped strip's leftover remainder can grow a pane past its maximum size                                                                   | src/layout/strip.ts:270 (stepped)                                                    |     – |     0 | medium   |
| D14 | Overlap mode leaves an unused band as wide as the configured gaps instead of filling the strip                                                 | src/layout/strip.ts:933 (overlapSpacing)                                             |     – |     0 | medium   |
| D15 | In an empty, narrow strip, every reveal handle can land outside the viewport                                                                   | src/layout/strip.ts:625 (revealHandles)                                              |     2 |     3 | medium   |
| D16 | A scroll seam can resize a pane past the maximum it advertises                                                                                 | src/layout/strip/bounds.ts:45 (rawBoundsFor)                                         |     1 |     3 | medium   |
| D17 | Dragging a stepped neighbor seam can move it the opposite way from the pointer                                                                 | src/layout/strip/drag/dispatch.ts:74 (dispatchStrip)                                 |     1 |     2 | medium   |
| D18 | A one-pixel drag can make an overlap seam jump to the viewport edge                                                                            | src/layout/strip/drag/dispatch.ts:130 (dispatchStrip)                                |     1 |     1 | medium   |
| D19 | A pane's maximum size can arm the destruction of its neighbor                                                                                  | src/layout/strip/handles.ts:28 (buryFor)                                             |     1 |     2 | high     |
| D20 | Resizing panes can bring a withheld pane back into the same row                                                                                | src/layout/strip/placed.ts:46 (placedOf)                                             |     1 |     2 | medium   |
| D21 | A stepped redistribute drag can store a size below the pane's minimum                                                                          | src/layout/strip/drag/dispatch.ts:138 (dispatchStrip)                                |     1 |     3 | medium   |
| D22 | Shrinking a capped share in a roomy row leaves the pane at its cap                                                                             | src/layout/strip/drag/stored.ts:71 (toStored)                                        |     1 |     3 | medium   |
| D23 | A locked pane can make a neighbor seam that looks enabled refuse every drag                                                                    | src/layout/strip/layout.ts:87 (layoutStrip)                                          |     1 |     4 | medium   |
| D24 | An end-justified stepped seam advertises a keyboard endpoint it cannot reach                                                                   | src/layout/strip/bounds.ts:114 (trailingBounds)                                      |     1 |     3 | medium   |
| D25 | Unplaced mode shrinks preferred-size panes that should be withheld instead of withholding them                                                 | src/layout/strip/placed.ts:46 (placedOf)                                             |     2 |     2 | medium   |
| D26 | Dragging outward at a hard limit converts an entire preferred-size row to fixed pixel sizes                                                    | src/layout/strip/drag/dispatch.ts:163 (dispatchStrip)                                |     2 |     1 | medium   |
| D27 | Fixed sizes and shares supplied through the deprecated LayoutItem.meta field are ignored by the strip                                          | src/layout/strip/extent.ts:20 (explicitAxis)                                         |     2 |     2 | medium   |
| D28 | A zero-width pane cannot absorb space during a seam drag in a full end-justified row                                                           | src/layout/strip/drag/travel.ts:30 (shareOut)                                        |     2 |     1 | medium   |
| D29 | A turned content-sized pane reserves its unrotated main-axis measurement                                                                       | src/layout/strip/extent.ts:43 (requestedAxis)                                        |     2 |     2 | medium   |
| D30 | Stepping can pull a deliberately undersized pane up above its minimum                                                                          | src/layout/strip/step.ts:24 (snapAxis)                                               |     3 |     3 | low      |
| D31 | An end-aligned seam can get stuck when the row fills exactly                                                                                   | src/layout/strip/row.ts:145 (resizesTrailing)                                        |     3 |     2 | medium   |
| D32 | One narrow pane can disable a custom overlap peek for wider panes                                                                              | src/layout/strip/row.ts:197 (overlapSpacing)                                         |     3 |     1 | low      |
| D33 | An unplaced fixed pane makes preferred-size siblings squeeze in unplaced mode                                                                  | src/layout/strip.ts:1094 (placedOf)                                                  |     – |     0 | medium   |
| D34 | Scroll seam bounds leave out the pane's current size and its allowed growth                                                                    | src/layout/strip.ts:357 (rawBoundsFor)                                               |     5 |     3 | medium   |
| D35 | Growing a pane in a full end-aligned strip can leave its seam where it was                                                                     | src/layout/strip.ts:1489 (stripStrategy.dispatchAffordance)                          |     9 |     1 | medium   |
| D36 | A stepped neighbor seam can move opposite the pointer when the pane is at its maximum                                                          | src/layout/strip.ts:1372 (stripStrategy.dispatchAffordance)                          |     – |     0 | medium   |
| D37 | A stepped redistribute drag can store a width below the pane's minimum                                                                         | src/layout/strip.ts:1438 (stripStrategy.dispatchAffordance)                          |     – |     0 | medium   |
| D38 | A stepped sticky seam jumps by the scroll offset on the first drag                                                                             | src/layout/strip.ts:1035 (steppedTarget)                                             |     – |     0 | medium   |
| D39 | Content measurement reserves the unturned extent for a turned pane                                                                             | src/layout/strip.ts:190 (naturalAxis)                                                |     – |     0 | medium   |
| D40 | A resize can store a new share without moving a capped pane                                                                                    | src/layout/strip.ts:741 (toStored)                                                   |     – |     0 | medium   |
| D41 | A turned pane jumps to full cross-axis size at the end of an animation to zero                                                                 | src/layout/strip.ts:541 (crossOf)                                                    |     8 |     2 | medium   |
| D42 | Overlap mode reports overflow even when overlapping the panes further would absorb it                                                          | src/layout/strip/row.ts:194 (overlapSpacing)                                         |     4 |     1 | medium   |
| D43 | Stepping re-grows an oversized first pane after the oversize clamp, undoing the clamp                                                          | src/layout/strip/row.ts:27 (mainSizes)                                               |     4 |     2 | medium   |
| D44 | With stepping on, a neighbor seam drag changes the size of a third pane that is not beside the seam                                            | src/layout/strip/drag/dispatch.ts:77 (dispatchStrip)                                 |     4 |     3 | medium   |
| D45 | A sibling below its minimum size uses up resize room it does not need, shrinking the seam's ceiling                                            | src/layout/strip/bounds.ts:15 (resizeCeiling)                                        |     4 |     1 | medium   |
| D46 | A neighbor drag stores fixed pixel sizes for panes that were sized by share                                                                    | src/layout/strip/drag/stored.ts:96 (toStored)                                        |     4 |     5 | medium   |
| D47 | Unplaced mode withholds panes that would fit at their declared shares                                                                          | src/layout/strip/placed.ts:48 (placedOf)                                             |     4 |     3 | medium   |
| D48 | Dragging a deliberately undersized pane open makes it jump past the pointer                                                                    | src/layout/strip/drag/dispatch.ts:107 (dispatchStrip)                                |     4 |     2 | medium   |
| D49 | In a full end-aligned row, a seam drag resizes the panes before the seam past the stop the seam advertises                                     | src/layout/strip/drag/dispatch.ts:156 (dispatchStrip)                                |     4 |     4 | medium   |
| D50 | A stepped seam turns off overshoot at the lowest size it can actually reach                                                                    | src/layout/strip/layout.ts:112 (layoutStrip)                                         |     4 |     1 | low      |
| D51 | A pane locked against resizing automatically still shrinks during a redistribute drag                                                          | src/layout/strip/drag/dispatch.ts:150 (dispatchStrip)                                |     4 |     2 | medium   |
| D52 | Reveal handles of neighboring slots can land on the same rectangle                                                                             | src/layout/strip/handles.ts:83 (revealHandles)                                       |     4 |     1 | low      |
| D53 | A turned pane loses its cross-axis alignment after it shrinks                                                                                  | src/layout/strip/shape.ts:43 (crossOf)                                               |     4 |     1 | low      |
| D54 | A turned content-sized pane reserves its preferred width instead of its measured width                                                         | src/layout/strip/extent.ts:58 (naturalAxis)                                          |     5 |     2 | medium   |
| D55 | In an overlapping row, the second seam moves only half as far as the pointer                                                                   | src/layout/strip/drag/dispatch.ts:152 (dispatchStrip)                                |     5 |     2 | medium   |
| D56 | Stepping can shrink an oversized pane below the oversize clamp the strip advertises                                                            | src/layout/strip/step.ts:60 (stepped)                                                |     5 |     1 | low      |
| D57 | A pane's resize lock hides a handle that only reveals the pane                                                                                 | src/layout/strip/handles.ts:100 (revealHandles)                                      |     5 |     2 | medium   |
| D58 | Extent admission and layout disagree about preferred sizes in mixed rows                                                                       | src/layout/strip/row.ts:42 (resolveRow)                                              |     6 |     1 | medium   |
| D59 | A negative gap lets an oversized pane bypass the unplaced-mode oversize clamp                                                                  | src/layout/strip/placed.ts:48 (placedOf)                                             |     6 |     1 | low      |
| D60 | A scroll seam shrinks its sibling only when a single drag event crosses the viewport limit, so the result depends on pointer event granularity | src/layout/strip/drag/dispatch.ts:153 (dispatchStrip)                                |     7 |     2 | medium   |
| D61 | Full end alignment disables a seam that could still resize around a locked pane                                                                | src/layout/strip/layout.ts:99 (layoutStrip)                                          |     7 |     1 | medium   |
| D62 | A hidden pane's reveal handle disappears when its slot comes before a sticky pane                                                              | src/layout/strip/handles.ts:79 (revealHandles)                                       |     7 |     1 | medium   |
| D63 | A neighbor drag can move an overlapping seam farther than the pointer moved                                                                    | src/layout/strip/drag/dispatch.ts:71 (dispatchStrip)                                 |     7 |     3 | medium   |
| D64 | In unplaced mode, a neighbor seam drag can evict (withhold) a pane that is not beside the seam                                                 | src/layout/strip/drag/dispatch.ts:81 (dispatchStrip)                                 |     8 |     1 | medium   |
| D65 | A neighbor seam drag can evict (withhold) the adjacent pane on the other side of the seam                                                      | src/layout/strip/drag/dispatch.ts:77 (dispatchStrip)                                 |     9 |     1 | medium   |
| D66 | Stepping leaves a full row short of the strip's extent when every pane is an intentional sliver                                                | src/layout/strip/step.ts:66 (stepped)                                                |     9 |     1 | low      |
| D67 | A sticky fill pane hides the reveal handle of a hidden pane whose slot trails it                                                               | src/layout/strip/handles.ts:85 (revealHandles)                                       |     9 |     1 | medium   |
