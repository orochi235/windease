# layout.strip_2: saturation

Repeated blind reviews of the area `layout.strip_2` (10 files, 1022 lines) at the frozen commit
`b2c92f5949`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: D90 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.52. `skulkr ledger report layout.strip_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   2 |        5 |   5 |   0 |          – |      – |        – | $0.48 |    $0.10 |     3.3 |
|   2 | codex  |        4 |   2 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.46 |    $0.13 |     3.0 |
|   3 | codex  |        4 |   2 |       10 |   9 |   1 |       22.0 |   12.0 |    73.6% | $0.36 |    $0.13 |     2.2 |
|   4 | codex  |        5 |   2 |       12 |   9 |   2 |       27.2 |   15.2 |    49.0% | $0.43 |    $0.14 |     2.7 |
|   5 | codex  |        4 |   0 |       13 |   9 |   3 |       23.8 |   10.8 |    40.6% | $0.45 |    $0.17 |     2.6 |
|   6 | codex  |        5 |   2 |       15 |   9 |   5 |       21.8 |    6.8 |    30.7% | $0.44 |    $0.17 |     2.6 |
|   7 | codex  |        4 |   2 |       19 |  13 |   5 |       33.5 |   14.5 |    41.2% | $0.48 |    $0.16 |     2.6 |
|   8 | codex  |        5 |   3 |       22 |  15 |   6 |       38.4 |   16.4 |    42.1% | $0.47 |    $0.16 |     2.8 |
|   9 | codex  |        4 |   3 |       25 |  18 |   5 |       53.8 |   28.8 |    46.8% | $0.57 |    $0.17 |     3.7 |
|  10 | codex  |        6 |   1 |       29 |  22 |   5 |       72.6 |   43.6 |    51.1% | $0.43 |    $0.16 |     2.2 |
|  11 | codex  |        5 |   0 |       30 |  22 |   6 |       66.7 |   36.7 |    47.4% | $0.49 |    $0.17 |     3.1 |
|  12 | codex  |        5 |   5 |       35 |  27 |   6 |       90.7 |   55.7 |    53.0% | $0.49 |    $0.16 |     2.7 |
|  13 | codex  |        4 |   2 |       37 |  27 |   8 |       79.1 |   42.1 |    48.5% | $0.49 |    $0.16 |     2.8 |
|  14 | codex  |        6 |   3 |       40 |  29 |   7 |       95.8 |   55.8 |    47.4% | $0.49 |    $0.16 |     2.8 |
|  15 | codex  |        4 |   0 |       40 |  28 |   7 |       92.3 |   52.3 |    42.9% | $0.55 |    $0.18 |     3.0 |
|  16 | codex  |        4 |   1 |       41 |  28 |   8 |       86.9 |   45.9 |    40.3% | $0.37 |    $0.18 |     2.0 |
|  17 | codex  |        5 |   5 |       46 |  33 |   8 |      110.1 |   64.1 |    44.5% | $0.44 |    $0.17 |     3.3 |
|  18 | codex  |        3 |   2 |       48 |  34 |   9 |      108.7 |   60.7 |    44.0% | $0.59 |    $0.18 |     3.8 |
|  19 | codex  |        4 |   0 |       48 |  31 |  11 |       89.4 |   41.4 |    37.8% | $0.46 |    $0.19 |     2.6 |
|  20 | codex  |        6 |   2 |       50 |  31 |  12 |       88.0 |   38.0 |    35.0% | $0.53 |    $0.19 |     3.0 |
|  21 | codex  |        4 |   3 |       53 |  34 |  12 |       98.9 |   45.9 |    36.9% | $0.49 |    $0.19 |     3.1 |
|  22 | codex  |        6 |   6 |       59 |  40 |  12 |      122.6 |   63.6 |    40.9% | $0.42 |    $0.18 |     2.1 |
|  23 | codex  |        8 |   4 |       63 |  40 |  16 |      110.8 |   47.8 |    37.5% | $0.57 |    $0.17 |     3.4 |
|  24 | codex  |        6 |   1 |       64 |  40 |  13 |      123.0 |   59.0 |    35.7% | $0.46 |    $0.18 |     2.6 |
|  25 | codex  |        6 |   0 |       64 |  38 |  14 |      113.5 |   49.5 |    32.1% | $0.42 |    $0.19 |     2.1 |
|  26 | codex  |        5 |   0 |       64 |  38 |  12 |      121.9 |   57.9 |    30.9% | $0.46 |    $0.19 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       15.8 |    4.8 |    11.1% |       – |
| all sources | Chao2     |        40 |       88 |       26.0 |   33.9 |    21.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                        | where                                                                                     | first | codex | severity |
|------|---------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1   | A pane's maximum size can arm the destruction of its neighbor                                                 | src/layout/strip/handles.ts:28 (buryFor)                                                  |     – |     0 | high     |
| D2   | Resizing panes can bring a withheld pane back into the same row                                               | src/layout/strip/placed.ts:46 (placedOf)                                                  |     1 |     1 | medium   |
| D3   | A locked pane can make a neighbor seam that looks enabled refuse every drag                                   | src/layout/strip/layout.ts:87 (layoutStrip)                                               |     – |     0 | medium   |
| D4   | Unplaced mode shrinks preferred-size panes that should be withheld instead of withholding them                | src/layout/strip/placed.ts:46 (placedOf)                                                  |     – |     0 | medium   |
| D5   | Stepping can pull a deliberately undersized pane up above its minimum                                         | src/layout/strip/step.ts:24 (snapAxis)                                                    |     – |     0 | low      |
| D6   | An end-aligned seam can get stuck when the row fills exactly                                                  | src/layout/strip/row.ts:145 (resizesTrailing)                                             |     1 |     1 | medium   |
| D7   | One narrow pane can disable a custom overlap peek for wider panes                                             | src/layout/strip/row.ts:197 (overlapSpacing)                                              |    11 |     1 | low      |
| D8   | Overlap mode reports overflow even when overlapping the panes further would absorb it                         | src/layout/strip/row.ts:194 (overlapSpacing)                                              |     – |     0 | medium   |
| D9   | Stepping re-grows an oversized first pane after the oversize clamp, undoing the clamp                         | src/layout/strip/row.ts:27 (mainSizes)                                                    |     – |     0 | medium   |
| D10  | Unplaced mode withholds panes that would fit at their declared shares                                         | src/layout/strip/placed.ts:48 (placedOf)                                                  |     5 |     1 | medium   |
| D11  | A stepped seam turns off overshoot at the lowest size it can actually reach                                   | src/layout/strip/layout.ts:112 (layoutStrip)                                              |     – |     0 | low      |
| D12  | Reveal handles of neighboring slots can land on the same rectangle                                            | src/layout/strip/handles.ts:83 (revealHandles)                                            |     – |     0 | low      |
| D13  | A turned pane loses its cross-axis alignment after it shrinks                                                 | src/layout/strip/shape.ts:43 (crossOf)                                                    |     – |     0 | low      |
| D14  | Stepping can shrink an oversized pane below the oversize clamp the strip advertises                           | src/layout/strip/step.ts:60 (stepped)                                                     |     – |     0 | low      |
| D15  | A pane's resize lock hides a handle that only reveals the pane                                                | src/layout/strip/handles.ts:100 (revealHandles)                                           |     – |     0 | medium   |
| D16  | Extent admission and layout disagree about preferred sizes in mixed rows                                      | src/layout/strip/row.ts:42 (resolveRow)                                                   |     – |     0 | medium   |
| D17  | A negative gap lets an oversized pane bypass the unplaced-mode oversize clamp                                 | src/layout/strip/placed.ts:48 (placedOf)                                                  |     – |     0 | low      |
| D18  | Full end alignment disables a seam that could still resize around a locked pane                               | src/layout/strip/layout.ts:99 (layoutStrip)                                               |     – |     0 | medium   |
| D19  | A hidden pane's reveal handle disappears when its slot comes before a sticky pane                             | src/layout/strip/handles.ts:79 (revealHandles)                                            |     – |     0 | medium   |
| D20  | Stepping leaves a full row short of the strip's extent when every pane is an intentional sliver               | src/layout/strip/step.ts:66 (stepped)                                                     |    10 |     1 | low      |
| D21  | A sticky fill pane hides the reveal handle of a hidden pane whose slot trails it                              | src/layout/strip/handles.ts:85 (revealHandles)                                            |     – |     0 | medium   |
| D22  | Overlap seam bounds miscount the seam's keyboard travel and its overshoot                                     | src/layout/strip/layout.ts:85 (layoutStrip)                                               |     1 |     1 | medium   |
| D23  | Neighbor resize bounds advertise space that the strip then refuses to resize into                             | src/layout/strip/layout.ts:85 (layoutStrip)                                               |     3 |     1 | medium   |
| D24  | When stepping rounds an off-grid fixed size, the rounding remainder is taken from a fill pane                 | src/layout/strip/step.ts:87 (stepped)                                                     |     – |     0 | low      |
| D25  | A reveal handle can cover a neighboring resize seam that is still live                                        | src/layout/strip/handles.ts:94 (revealHandles)                                            |     7 |     1 | medium   |
| D26  | Step rounding can give a deliberately zero-width pane visible space                                           | src/layout/strip/step.ts:66 (stepped)                                                     |     7 |     1 | medium   |
| D27  | A withheld pane can stop a neighbor seam short of its floor while overshoot still buries the dragged pane     | src/layout/strip/layout.ts:102 (seamData)                                                 |     – |     0 | medium   |
| D28  | A measured pane can lose its entire main extent on the final frame of a turn                                  | src/layout/strip/shape.ts:10 (preferredAxis)                                              |     – |     0 | medium   |
| D29  | Zoomed content jumps in size at an exact quarter turn                                                         | src/layout/strip/shape.ts:85 (zoomedStripRect)                                            |    10 |     1 | medium   |
| D30  | Resizing a share-sized pane beside an admitted preferred-size pane silently stores it as a fixed pixel size   | src/layout/strip/row.ts:91 (resolveRow)                                                   |     – |     0 | medium   |
| D31  | Stepping can resize a pane held by the collapse policy                                                        | src/layout/strip.ts:270 (stepped)                                                         |     – |     0 | medium   |
| D32  | A turned pane can draw across its siblings when its slot shrinks                                              | src/layout/strip.ts:537 (placedRect)                                                      |     – |     0 | medium   |
| D33  | Strip config checking flags crossAlign as an unknown key                                                      | src/layout/strip.ts:1092 (stripStrategy.configSpec)                                       |     – |     0 | low      |
| D34  | Overlap mode replaces a small positive gap with a negative gap                                                | src/layout/strip.ts:938 (overlapSpacing)                                                  |     – |     0 | medium   |
| D35  | Overlap overflow can omit the protruding right edge of a wide pane                                            | src/layout/strip.ts:1283 (layout)                                                         |     – |     0 | medium   |
| D36  | A stepped strip can shrink its last pane below its minimum and create overflow                                | src/layout/strip.ts:278 (stepped)                                                         |     – |     0 | medium   |
| D37  | Unplaced mode's default oversize clamp can still overflow on the first pane                                   | src/layout/strip.ts:1065 (placedOf), src/layout/strip.ts:435 (resolveRow)                 |     – |     0 | medium   |
| D38  | When extent capacity skips a pane, a collapsed child's slot is placed past the surviving siblings             | src/layout/strip.ts:1261 (stripStrategy.layout)                                           |     – |     0 | low      |
| D39  | The stepped strip's leftover remainder can grow a pane past its maximum size                                  | src/layout/strip.ts:270 (stepped)                                                         |     – |     0 | medium   |
| D40  | Overlap mode leaves an unused band as wide as the configured gaps instead of filling the strip                | src/layout/strip.ts:933 (overlapSpacing)                                                  |     – |     0 | medium   |
| D41  | In an empty, narrow strip, every reveal handle can land outside the viewport                                  | src/layout/strip.ts:625 (revealHandles)                                                   |    10 |     1 | medium   |
| D42  | An unplaced fixed pane makes preferred-size siblings squeeze in unplaced mode                                 | src/layout/strip.ts:1094 (placedOf)                                                       |     – |     0 | medium   |
| D43  | Growing a pane in a full end-aligned strip can leave its seam where it was                                    | src/layout/strip.ts:1489 (stripStrategy.dispatchAffordance)                               |     – |     0 | medium   |
| D44  | A turned pane jumps to full cross-axis size at the end of an animation to zero                                | src/layout/strip.ts:541 (crossOf)                                                         |     – |     0 | medium   |
| D45  | A pane's drawn size jumps when an animated turn reaches upright                                               | src/layout/strip/shape.ts:75 (placedRect), src/layout/strip/shape.ts:86 (zoomedStripRect) |     1 |     5 | medium   |
| D46  | A negative gap places a pane past the leading edge with no overflow reported                                  | src/layout/strip/layout.ts:195 (layoutStrip)                                              |     1 |     1 | medium   |
| D47  | A redistribute seam advertises travel that, if used, would replace a visible pane                             | src/layout/strip/layout.ts:84 (layoutStrip / seamData)                                    |     2 |     2 | medium   |
| D48  | Step rounding in snapAxis can push a pane past its effective maximum size                                     | src/layout/strip/step.ts:47 (snapAxis)                                                    |     2 |     2 | low      |
| D49  | A toolbar default size makes a proportional pane overflow and scroll                                          | src/layout/strip/row.ts:55 (resolveRow)                                                   |     3 |     2 | medium   |
| D50  | A pane is withheld when fractional pixel widths fit exactly, because the fit check has no rounding tolerance  | src/layout/strip/placed.ts:52 (placedOf)                                                  |     3 |     2 | low      |
| D51  | A drag source the strip withholds is still marked as an honored drop preview                                  | src/layout/strip/layout.ts:201 (layoutStrip)                                              |     4 |     1 | medium   |
| D52  | In a full end-aligned overlap strip, the seam advertises leftward travel that dispatch then refuses           | src/layout/strip/layout.ts:98 (layoutStrip)                                               |     4 |     2 | medium   |
| D53  | Share-sized panes inherit a pixel default size in intrinsicAxis, which skews the scroll and overlap budgets   | src/layout/strip/row.ts:131 (intrinsicAxis)                                               |     6 |     1 | medium   |
| D54  | A pixel-sized sibling stops a turned card from reserving its rotated footprint in a scroll strip              | src/layout/strip/row.ts:54 (resolveRow)                                                   |     6 |     1 | medium   |
| D55  | A small shrink jumps an oversized scrolling pane straight to the viewport width                               | src/layout/strip.ts:1394 (dispatchAffordance)                                             |     – |     0 | medium   |
| D56  | Focus succession can select a strip pane that has zero width                                                  | src/layout/strip/strategy.ts:58 (shownChildren)                                           |     7 |     5 | medium   |
| D57  | In unplaced mode, strip focus succession ignores content measurements                                         | src/layout/strip/strategy.ts:56 (shownChildren)                                           |     7 |     1 | medium   |
| D58  | When the strip overflows, the trailing reveal handle is placed outside the viewport                           | src/layout/strip/handles.ts:73 (revealHandles)                                            |     8 |     1 | medium   |
| D59  | Step rounding leaves three panes off the grid when one pane could absorb the remainder                        | src/layout/strip/step.ts:87 (stepped)                                                     |     8 |     1 | low      |
| D60  | A pane sized by its slot ignores an explicit turn unless it is zoomed                                         | src/layout/strip/shape.ts:75 (placedRect), src/layout/strip/shape.ts:87 (zoomedStripRect) |     8 |     1 | medium   |
| D61  | Coincident resize seams make one divider unreachable by pointer                                               | src/layout/strip/layout.ts:140 (layoutStrip)                                              |     9 |     2 | medium   |
| D62  | Reveal packing reverses the order of hidden panes around a narrow trailing pane                               | src/layout/strip/handles.ts:120 (revealHandles)                                           |     9 |     1 | low      |
| D63  | Extent-based overflow withholds a pinned pane before an unpinned sibling                                      | src/layout/strip/placed.ts:49 (placedOf)                                                  |     9 |     1 | medium   |
| D64  | A zoomed container with no children ignores the collapse policy                                               | src/layout/strip/layout.ts:56 (layoutStrip)                                               |    10 |     1 | medium   |
| D65  | Coincident sticky resize seams merge back into one when the strip scrolls, so one divider becomes unreachable | src/layout/strip/handles.ts:187 (stickTo)                                                 |    12 |     5 | medium   |
| D66  | A full end-aligned scroll strip advertises leftward seam travel that does not move the seam                   | src/layout/strip/layout.ts:101 (layoutStrip)                                              |    12 |     1 | medium   |
| D67  | A quarter-turned pane with only an aspect hint draws at the reciprocal aspect ratio                           | src/layout/strip/shape.ts:60 (crossOf)                                                    |    12 |     3 | medium   |
| D68  | A reveal can consume the pane's reveal handle while the pane stays unplaced                                   | src/layout/strip/handles.ts:139 (revealHandles)                                           |    12 |     1 | medium   |
| D69  | Headless focus succession includes panes whose configured width is always zero                                | src/layout/strip/strategy.ts:60 (shownChildren)                                           |    12 |     5 | medium   |
| D70  | A relocated reveal handle's pointer target can cover a neighboring resize seam that is still live             | src/layout/strip/handles.ts:130 (revealHandles)                                           |    13 |     1 | medium   |
| D71  | The step rounding remainder moves a pixel-sized pane off its grid when it sits beside a preferred-size pane   | src/layout/strip/step.ts:105 (stepped)                                                    |    13 |     1 | low      |
| D72  | In unplaced mode, a preferred-width hint can get panes withheld even when a share overrides that hint         | src/layout/strip/placed.ts:50 (placedOf)                                                  |    14 |     1 | medium   |
| D73  | Unplaced mode admits panes whose rendered boxes cross the strip's leading edge                                | src/layout/strip/placed.ts:51 (placedOf)                                                  |    14 |     2 | low      |
| D74  | A resize seam can remove a hidden pane's reveal handle, which is its only keyboard affordance                 | src/layout/strip/handles.ts:87 (revealHandles)                                            |    14 |     2 | low      |
| D75  | The step rounding remainder gives a pane whose default width is zero a visible width                          | src/layout/strip/step.ts:68 (stepped)                                                     |    16 |     1 | low      |
| D76  | A negative gap lets an admitted strip pane extend beyond the viewport                                         | src/layout/strip/placed.ts:56 (placedOf)                                                  |    17 |     2 | medium   |
| D77  | A turned aspect-only pane reserves the wrong cross extent at oblique angles                                   | src/layout/strip/shape.ts:62 (crossOf)                                                    |    17 |     5 | medium   |
| D78  | A negative gap can defeat the configured overlap peek                                                         | src/layout/strip/row.ts:211 (overlapSpacing)                                              |    17 |     1 | low      |
| D79  | Headless focus treats a guaranteed zero-width strip pane as eligible                                          | src/layout/strip/strategy.ts:63 (shownChildren)                                           |    17 |     3 | medium   |
| D80  | Sticky seams that coincide after scrolling cover each other                                                   | src/layout/strip/handles.ts:184 (stickTo)                                                 |    17 |     2 | medium   |
| D81  | End justification can clip a pane admitted in unplaced mode                                                   | src/layout/strip/placed.ts:68 (placedOf)                                                  |    18 |     2 | medium   |
| D82  | A cross-axis cap distorts a quarter-turned pane's declared aspect                                             | src/layout/strip/shape.ts:82 (placedRect)                                                 |    18 |     2 | medium   |
| D83  | An end-aligned seam cancels its own drag when the row becomes full                                            | src/layout/strip/layout.ts:163 (layoutStrip, seamData)                                    |    20 |     1 | medium   |
| D84  | A trailing reveal can open forward inside an occupied scrolling row                                           | src/layout/strip/layout.ts:243 (layoutStrip)                                              |    20 |     1 | low      |
| D85  | A pinned item can make unplaced mode admit a row that crosses the trailing edge                               | src/layout/strip/placed.ts:54 (placedOf)                                                  |    21 |     1 | medium   |
| D86  | An over-capacity strip refuses explicit same-parent reorder drops                                             | src/layout/strip/strategy.ts:45 (stripStrategy.canAccept)                                 |    21 |     1 | medium   |
| D87  | A negative gap can pin a sticky pane partly outside the viewport                                              | src/layout/strip/handles.ts:205 (stickTo)                                                 |    21 |     1 | low      |
| D88  | A stepped sticky seam jumps by the scroll offset on the first drag                                            | src/layout/strip.ts:1035 (steppedTarget)                                                  |     – |     0 | medium   |
| D89  | Scroll seam bounds leave out the pane's current size and its allowed growth                                   | src/layout/strip.ts:357 (rawBoundsFor)                                                    |     – |     0 | medium   |
| D90  | A zero-extent collapsed pane adds a phantom gap to a nested strip's limits                                    | src/layout/strip/limits.ts:28 (stripLimits)                                               |    22 |     5 | medium   |
| D91  | A negative gap can make a nested strip advertise less space than its widest pane needs                        | src/layout/strip/limits.ts:39 (stripLimits)                                               |    22 |     4 | medium   |
| D92  | End justification can push a fitting overlapping row outside its container                                    | src/layout/strip/row.ts:283 (rowSpacing)                                                  |    22 |     3 | medium   |
| D93  | A stepped seam can bury a pane whose neighbor merely reached its cap                                          | src/layout/strip/reach.ts:182 (seamBounds)                                                |    22 |     4 | high     |
| D94  | Centered seams announce bounds that disagree with their values at the endpoints                               | src/layout/strip/layout.ts:129 (layoutStrip)                                              |    22 |     1 | medium   |
| D95  | Stepping can overflow a row that admitted both panes under the unplaced policy                                | src/layout/strip/step.ts:74 (stepped)                                                     |    22 |     5 | medium   |
| D96  | A nested strip containing only collapsed headers loses its main-axis minimum                                  | src/layout/strip/limits.ts:24 (stripLimits)                                               |    23 |     3 | medium   |
| D97  | Cross-axis caps constrain parents even when shaped panes already fit                                          | src/layout/strip/limits.ts:52 (stripLimits)                                               |    23 |     1 | medium   |
| D98  | A capped locked fill pane blocks seam travel that would leave it unchanged                                    | src/layout/strip/reach.ts:255 (reachable)                                                 |    23 |     3 | medium   |
| D99  | Nested strip limits reverse the layout rule for a cap below a floor                                           | src/layout/strip/limits.ts:39 (stripLimits)                                               |    23 |     1 | low      |
| D100 | A collapsed rail can remove every unsized sibling from headless focus                                         | src/layout/strip/strategy.ts:72 (shownChildren)                                           |    24 |     1 | low      |
