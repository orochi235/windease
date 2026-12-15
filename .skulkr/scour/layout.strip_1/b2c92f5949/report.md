# layout.strip_1: saturation

Repeated blind reviews of the area `layout.strip_1` (7 files, 999 lines) at the frozen commit
`b2c92f5949`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.1%). The next defect should cost about $0.22. `skulkr scour report layout.strip_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   4 |        7 |   7 |   0 |          – |      – |        – | $0.42 |    $0.06 |     2.5 |
|   2 | codex  |        6 |   2 |       10 |   7 |   3 |       14.1 |    4.1 |    29.0% | $0.47 |    $0.09 |     3.1 |
|   3 | codex  |        8 |   5 |       15 |  10 |   4 |       23.3 |    8.3 |    34.0% | $0.48 |    $0.09 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        17 |       47 |       61.5 |   14.5 |    19.1% |       – |
| all sources | Chao2     |        17 |       47 |        3.0 |   14.5 |    19.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Stepping can resize a pane held by the collapse policy                                                                                         | src/layout/strip.ts:270 (stepped)                                                    |     – |     0 | medium   |
| D2  | A turned pane can draw across its siblings when its slot shrinks                                                                               | src/layout/strip.ts:537 (placedRect)                                                 |     – |     0 | medium   |
| D3  | Dragging beside unlocked panes can partially resize a row and then throw on a locked pane                                                      | src/layout/strip.ts:1349 (dispatchAffordance), src/layout/strip.ts:671 (storeWrites) |     – |     0 | high     |
| D4  | Strip config checking flags crossAlign as an unknown key                                                                                       | src/layout/strip.ts:1092 (stripStrategy.configSpec)                                  |     – |     0 | low      |
| D5  | Overlap mode replaces a small positive gap with a negative gap                                                                                 | src/layout/strip.ts:938 (overlapSpacing)                                             |     – |     0 | medium   |
| D6  | Overlap overflow can omit the protruding right edge of a wide pane                                                                             | src/layout/strip.ts:1283 (layout)                                                    |     – |     0 | medium   |
| D7  | A seam drag discards a scalar share on the perpendicular axis                                                                                  | src/layout/strip.ts:222 (withShare)                                                  |     – |     0 | medium   |
| D8  | A stepped strip can shrink its last pane below its minimum and create overflow                                                                 | src/layout/strip.ts:278 (stepped)                                                    |     – |     0 | medium   |
| D9  | A small shrink jumps an oversized scrolling pane straight to the viewport width                                                                | src/layout/strip.ts:1394 (dispatchAffordance)                                        |     – |     0 | medium   |
| D10 | Unplaced mode's default oversize clamp can still overflow on the first pane                                                                    | src/layout/strip.ts:1065 (placedOf), src/layout/strip.ts:435 (resolveRow)            |     – |     0 | medium   |
| D11 | A stepped strip snaps from the raw pointer position, ignoring the off-center grab offset, so the seam jumps when grabbed                       | src/layout/strip.ts:1004 (steppedTarget)                                             |     – |     0 | medium   |
| D12 | When extent capacity skips a pane, a collapsed child's slot is placed past the surviving siblings                                              | src/layout/strip.ts:1261 (stripStrategy.layout)                                      |     – |     0 | low      |
| D13 | The stepped strip's leftover remainder can grow a pane past its maximum size                                                                   | src/layout/strip.ts:270 (stepped)                                                    |     – |     0 | medium   |
| D14 | Overlap mode leaves an unused band as wide as the configured gaps instead of filling the strip                                                 | src/layout/strip.ts:933 (overlapSpacing)                                             |     – |     0 | medium   |
| D15 | In an empty, narrow strip, every reveal handle can land outside the viewport                                                                   | src/layout/strip.ts:625 (revealHandles)                                              |     – |     0 | medium   |
| D16 | A scroll seam can resize a pane past the maximum it advertises                                                                                 | src/layout/strip/bounds.ts:45 (rawBoundsFor)                                         |     – |     0 | medium   |
| D17 | Dragging a stepped neighbor seam can move it the opposite way from the pointer                                                                 | src/layout/strip/drag/dispatch.ts:74 (dispatchStrip)                                 |     – |     0 | medium   |
| D18 | A one-pixel drag can make an overlap seam jump to the viewport edge                                                                            | src/layout/strip/drag/dispatch.ts:130 (dispatchStrip)                                |     – |     0 | medium   |
| D19 | A stepped redistribute drag can store a size below the pane's minimum                                                                          | src/layout/strip/drag/dispatch.ts:138 (dispatchStrip)                                |     – |     0 | medium   |
| D20 | Shrinking a capped share in a roomy row leaves the pane at its cap                                                                             | src/layout/strip/drag/stored.ts:71 (toStored)                                        |     – |     0 | medium   |
| D21 | An end-justified stepped seam advertises a keyboard endpoint it cannot reach                                                                   | src/layout/strip/bounds.ts:114 (trailingBounds)                                      |     – |     0 | medium   |
| D22 | Dragging outward at a hard limit converts an entire preferred-size row to fixed pixel sizes                                                    | src/layout/strip/drag/dispatch.ts:163 (dispatchStrip)                                |     – |     0 | medium   |
| D23 | Fixed sizes and shares supplied through the deprecated LayoutItem.meta field are ignored by the strip                                          | src/layout/strip/extent.ts:20 (explicitAxis)                                         |     – |     0 | medium   |
| D24 | A zero-width pane cannot absorb space during a seam drag in a full end-justified row                                                           | src/layout/strip/drag/travel.ts:30 (shareOut)                                        |     – |     0 | medium   |
| D25 | A turned content-sized pane reserves its unrotated main-axis measurement                                                                       | src/layout/strip/extent.ts:43 (requestedAxis)                                        |     – |     0 | medium   |
| D26 | An unplaced fixed pane makes preferred-size siblings squeeze in unplaced mode                                                                  | src/layout/strip.ts:1094 (placedOf)                                                  |     – |     0 | medium   |
| D27 | Scroll seam bounds leave out the pane's current size and its allowed growth                                                                    | src/layout/strip.ts:357 (rawBoundsFor)                                               |     – |     0 | medium   |
| D28 | Growing a pane in a full end-aligned strip can leave its seam where it was                                                                     | src/layout/strip.ts:1489 (stripStrategy.dispatchAffordance)                          |     1 |     1 | medium   |
| D29 | A stepped neighbor seam can move opposite the pointer when the pane is at its maximum                                                          | src/layout/strip.ts:1372 (stripStrategy.dispatchAffordance)                          |     – |     0 | medium   |
| D30 | A stepped redistribute drag can store a width below the pane's minimum                                                                         | src/layout/strip.ts:1438 (stripStrategy.dispatchAffordance)                          |     – |     0 | medium   |
| D31 | A stepped sticky seam jumps by the scroll offset on the first drag                                                                             | src/layout/strip.ts:1035 (steppedTarget)                                             |     – |     0 | medium   |
| D32 | Content measurement reserves the unturned extent for a turned pane                                                                             | src/layout/strip.ts:190 (naturalAxis)                                                |     – |     0 | medium   |
| D33 | A resize can store a new share without moving a capped pane                                                                                    | src/layout/strip.ts:741 (toStored)                                                   |     – |     0 | medium   |
| D34 | A turned pane jumps to full cross-axis size at the end of an animation to zero                                                                 | src/layout/strip.ts:541 (crossOf)                                                    |     – |     0 | medium   |
| D35 | With stepping on, a neighbor seam drag changes the size of a third pane that is not beside the seam                                            | src/layout/strip/drag/dispatch.ts:77 (dispatchStrip)                                 |     – |     0 | medium   |
| D36 | A sibling below its minimum size uses up resize room it does not need, shrinking the seam's ceiling                                            | src/layout/strip/bounds.ts:15 (resizeCeiling)                                        |     – |     0 | medium   |
| D37 | A neighbor drag stores fixed pixel sizes for panes that were sized by share                                                                    | src/layout/strip/drag/stored.ts:96 (toStored)                                        |     1 |     2 | medium   |
| D38 | Dragging a deliberately undersized pane open makes it jump past the pointer                                                                    | src/layout/strip/drag/dispatch.ts:107 (dispatchStrip)                                |     – |     0 | medium   |
| D39 | In a full end-aligned row, a seam drag resizes the panes before the seam past the stop the seam advertises                                     | src/layout/strip/drag/dispatch.ts:156 (dispatchStrip)                                |     2 |     1 | medium   |
| D40 | A pane locked against resizing automatically still shrinks during a redistribute drag                                                          | src/layout/strip/drag/dispatch.ts:150 (dispatchStrip)                                |     – |     0 | medium   |
| D41 | A turned content-sized pane reserves its preferred width instead of its measured width                                                         | src/layout/strip/extent.ts:58 (naturalAxis)                                          |     – |     0 | medium   |
| D42 | In an overlapping row, the second seam moves only half as far as the pointer                                                                   | src/layout/strip/drag/dispatch.ts:152 (dispatchStrip)                                |     – |     0 | medium   |
| D43 | A scroll seam shrinks its sibling only when a single drag event crosses the viewport limit, so the result depends on pointer event granularity | src/layout/strip/drag/dispatch.ts:153 (dispatchStrip)                                |     – |     0 | medium   |
| D44 | A neighbor drag can move an overlapping seam farther than the pointer moved                                                                    | src/layout/strip/drag/dispatch.ts:71 (dispatchStrip)                                 |     – |     0 | medium   |
| D45 | In unplaced mode, a neighbor seam drag can evict (withhold) a pane that is not beside the seam                                                 | src/layout/strip/drag/dispatch.ts:81 (dispatchStrip)                                 |     – |     0 | medium   |
| D46 | A neighbor seam drag can evict (withhold) the adjacent pane on the other side of the seam                                                      | src/layout/strip/drag/dispatch.ts:77 (dispatchStrip)                                 |     – |     0 | medium   |
| D47 | A resize that first creates overlap between panes shrinks a pane the drag did not touch                                                        | src/layout/strip/drag/dispatch.ts:217 (dispatchStrip)                                |     – |     0 | medium   |
| D48 | A stepped resize ignores a drag that supplies only the documented pointer target                                                               | src/layout/strip/drag/dispatch.ts:75 (dispatchStrip)                                 |     – |     0 | medium   |
| D49 | A redistribute drag can replace the visible neighbor with a withheld pane                                                                      | src/layout/strip/drag/dispatch.ts:242 (dispatchStrip)                                |     – |     0 | medium   |
| D50 | Center-justified resize overshoots when a scroll row goes from overflowing to fitting                                                          | src/layout/strip/drag/travel.ts:102 (seamGrowth)                                     |     – |     0 | medium   |
| D51 | Growing a deliberately small pane can shrink a resize-locked sibling                                                                           | src/layout/strip/bounds.ts:27 (resizeCeiling)                                        |     – |     0 | medium   |
| D52 | The documented defaultItemSize rule fails beside a pixel-sized pane                                                                            | src/layout/strip/config.ts:11 (StripConfig.defaultItemSize)                          |     1 |     1 | medium   |
| D53 | Hiding and then revealing a pane can leave an unrelated resize-locked pane pinned at a fixed size                                              | src/layout/strip/drag/stored.ts:161 (pinRest)                                        |     – |     0 | medium   |
| D54 | When the pane after a resize seam is locked, the seam's ceiling is capped at the viewport edge, so the seam stops there.                       | src/layout/strip/bounds.ts:25 (resizeCeiling)                                        |     – |     0 | medium   |
| D55 | Redistribute seam bounds advertise endpoints whose reach would admit a withheld pane                                                           | src/layout/strip/bounds.ts:47 (boundsFor)                                            |     1 |     3 | medium   |
| D56 | A full end-aligned overlap strip ignores leftward seam drags                                                                                   | src/layout/strip/drag/dispatch.ts:123 (dispatchStrip)                                |     1 |     2 | medium   |
| D57 | Neighbor admission can jump the seam over an interval that ordinary drags cannot cross                                                         | src/layout/strip/drag/admission.ts:37 (admittedTarget)                               |     1 |     2 | medium   |
| D58 | Stepped overlap drags can pick the farther of two candidate seam positions instead of the nearer                                               | src/layout/strip/drag/travel.ts:73 (overlapTarget)                                   |     1 |     2 | low      |
| D59 | The default toolbar size (defaultItemSize) stops applying once a pane gets a stored size                                                       | src/layout/strip/config.ts:12 (StripConfig.defaultItemSize)                          |     2 |     1 | low      |
| D60 | A centered seam overshoots the pointer when a fill sibling hits its cap during a drag                                                          | src/layout/strip/drag/dispatch.ts:144 (dispatchStrip)                                |     2 |     1 | medium   |
| D61 | A scroll pane with no maxSize stops growing at a point where a pane with a maxSize can keep growing                                            | src/layout/strip/bounds.ts:29 (resizeCeiling)                                        |     3 |     1 | medium   |
| D62 | A neighbor drag permanently replaces the preferred sizing of a sibling the drag did not touch                                                  | src/layout/strip/drag/stored.ts:161 (pinRest)                                        |     3 |     1 | medium   |
| D63 | Dragging a blocked seam resizes panes on its other side while the seam itself stays put                                                        | src/layout/strip/drag/travel.ts:53 (shareOut)                                        |     3 |     1 | medium   |
| D64 | A drag in a roomy row freezes measured panes at fixed sizes even though they gave up no width                                                  | src/layout/strip/drag/dispatch.ts:166 (dispatchStrip)                                |     3 |     1 | medium   |
| D65 | Leaving defaultItemSize unset behaves differently from setting it to its documented default value                                              | src/layout/strip/config.ts:12 (StripConfig.defaultItemSize)                          |     3 |     1 | low      |
