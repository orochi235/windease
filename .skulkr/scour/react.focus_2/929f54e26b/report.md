# react.focus_2: saturation

Repeated blind reviews of the area `react.focus_2` (6 files, 1107 lines) at the frozen commit
`929f54e26b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: D47 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr ledger report react.focus_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.26 |    $0.06 |     1.8 |
|   2 | codex  |        6 |   4 |        8 |   6 |   2 |       12.5 |    4.5 |    36.0% | $0.27 |    $0.07 |     1.3 |
|   3 | codex  |        6 |   2 |       10 |   6 |   2 |       16.0 |    6.0 |    28.1% | $0.31 |    $0.08 |     1.4 |
|   4 | codex  |        3 |   1 |       11 |   7 |   2 |       20.2 |    9.2 |    30.9% | $0.39 |    $0.11 |     2.1 |
|   5 | codex  |        3 |   3 |       14 |  10 |   2 |       34.0 |   20.0 |    41.3% | $0.29 |    $0.11 |     1.6 |
|   6 | codex  |        3 |   1 |       15 |  10 |   3 |       28.9 |   13.9 |    35.7% | $0.31 |    $0.12 |     1.6 |
|   7 | codex  |        5 |   5 |       20 |  15 |   3 |       52.1 |   32.1 |    46.9% | $0.39 |    $0.11 |     2.4 |
|   8 | codex  |        7 |   3 |       23 |  14 |   7 |       35.3 |   12.3 |    33.1% | $0.39 |    $0.11 |     2.5 |
|   9 | codex  |        8 |   5 |       28 |  18 |   6 |       52.0 |   24.0 |    36.9% | $0.43 |    $0.11 |     2.9 |
|  10 | codex  |        8 |   3 |       31 |  20 |   5 |       67.0 |   36.0 |    35.7% | $0.51 |    $0.11 |     3.4 |
|  11 | codex  |        5 |   1 |       32 |  20 |   4 |       77.5 |   45.5 |    33.2% | $0.39 |    $0.12 |     2.6 |
|  12 | codex  |        6 |   1 |       33 |  20 |   5 |       69.7 |   36.7 |    29.9% | $0.38 |    $0.13 |     2.8 |
|  13 | codex  |        5 |   5 |       38 |  25 |   5 |       95.7 |   57.7 |    35.1% | $0.40 |    $0.12 |     2.6 |
|  14 | codex  |        6 |   4 |       42 |  27 |   7 |       90.4 |   48.4 |    34.6% | $0.49 |    $0.12 |     3.1 |
|  15 | codex  |        5 |   2 |       44 |  28 |   6 |      105.0 |   61.0 |    34.0% | $0.45 |    $0.13 |     2.6 |
|  16 | codex  |        5 |   0 |       44 |  25 |   9 |       76.6 |   32.6 |    28.1% | $0.40 |    $0.14 |     2.3 |
|  17 | codex  |        5 |   2 |       46 |  26 |  10 |       77.8 |   31.8 |    27.6% | $0.43 |    $0.14 |     2.5 |
|  18 | codex  |        7 |   7 |       53 |  33 |  10 |      104.4 |   51.4 |    32.8% | $0.42 |    $0.13 |     2.1 |
|  19 | codex  |        5 |   3 |       56 |  34 |  12 |      101.6 |   45.6 |    32.1% | $0.43 |    $0.13 |     2.4 |
|  20 | codex  |        5 |   3 |       59 |  36 |  12 |      110.3 |   51.3 |    32.5% | $0.55 |    $0.13 |     3.4 |
|  21 | codex  |        7 |   4 |       63 |  39 |  12 |      123.4 |   60.4 |    33.2% | $0.58 |    $0.13 |     3.9 |
|  22 | codex  |        5 |   2 |       65 |  39 |  14 |      116.9 |   51.9 |    31.7% | $0.39 |    $0.14 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       35.9 |   16.9 |    38.9% |       – |
| all sources | Chao2     |        22 |       65 |       22.0 |   51.9 |    31.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Flow geometry stays at the start of a completed transform transition                                                                | src/react/focus/useFlowGeometry.ts:178 (useFlowGeometry)               |     1 |     5 | medium   |
| D2  | Flow measurement misses visibility changes driven by custom data attributes                                                         | src/react/focus/useFlowGeometry.ts:251 (useFlowGeometry)               |     1 |     4 | medium   |
| D3  | CSS-hidden flow panes are still counted as peers after a reorder                                                                    | src/react/focus/useFlowGeometry.ts:114 (useFlowGeometry)               |     1 |     1 | medium   |
| D4  | CSS-hidden placed panes are reported as having unknown placement                                                                    | src/react/focus/usePublishGeometry.ts:400 (usePublishGeometry)         |     1 |     1 | medium   |
| D5  | Detached placed containers keep publishing geometry                                                                                 | src/react/focus/usePublishGeometry.ts:382 (usePublishGeometry)         |     2 |     1 | medium   |
| D6  | CSS-sticky axes use the wrong origin inside a settling placed container                                                             | src/react/focus/usePublishGeometry.ts:494 (usePublishGeometry)         |     2 |     2 | medium   |
| D7  | Flow harvesting can overwrite another container's child geometry                                                                    | src/react/focus/useFlowGeometry.ts:32 (flowPaneElements)               |     2 |     2 | medium   |
| D8  | Slotted pane attributes can change outside the geometry observers, leaving published geometry stale                                 | src/react/focus/usePublishGeometry.ts:290 (usePublishGeometry)         |     2 |     1 | medium   |
| D9  | A visible placement wrapper masks CSS hiding the pane inside it, so the hidden pane is treated as visible                           | src/react/focus/usePublishGeometry.ts:145 (scrolledSlots)              |     3 |     1 | medium   |
| D10 | Flow measurements use axis scales for pan under rotation, giving wrong geometry in a rotated container                              | src/react/focus/useFlowGeometry.ts:128 (measure)                       |     3 |     1 | low      |
| D11 | Flow geometry loses panes wrapped in an ordinary layout element                                                                     | src/react/focus/useFlowGeometry.ts:30 (flowPaneElements)               |     4 |     1 | medium   |
| D12 | Flow geometry is not remeasured when a host attribute change moves panes without resizing them, leaving it stale                    | src/react/focus/useFlowGeometry.ts:250 (useFlowGeometry)               |     5 |     2 | medium   |
| D13 | A CSS transition inside a flow container's descendant shadow root leaves flow geometry stale                                        | src/react/focus/useFlowGeometry.ts:178 (useFlowGeometry)               |     5 |     1 | medium   |
| D14 | A rotated sticky slot also freezes the non-sticky component of placement geometry                                                   | src/react/focus/placement-scroll.ts:16 (placementScroll)               |     5 |     1 | low      |
| D15 | A zero-height flow root blocks keyboard navigation into its visible overflow                                                        | src/react/focus/usePublishGeometry.ts:427 (usePublishGeometry)         |     6 |     1 | medium   |
| D16 | Removing a flow pane's shadow slot leaves its placement status unknown                                                              | src/react/focus/useFlowGeometry.ts:51 (flowPaneElements)               |     7 |     6 | medium   |
| D17 | Withdrawing a flow share can change exclusions without notifying geometry subscribers                                               | src/react/focus/useFlowGeometry.ts:120 (useFlowGeometry)               |     7 |     5 | medium   |
| D18 | A transform on a sticky element rotates the reported sticky axis                                                                    | src/react/focus/placement-scroll.ts:25 (placementScroll)               |     7 |     4 | medium   |
| D19 | A nested projected pane can cancel subtree observation of its outer pane                                                            | src/react/focus/visibility-watch.ts:73 (watchVisibility)               |     7 |     4 | medium   |
| D20 | Equal-rank views can mark a pane unplaced even though a second view draws it                                                        | src/react/focus/usePublishGeometry.ts:424 (usePublishGeometry)         |     7 |     3 | medium   |
| D21 | Inserting a sibling outside the focus root can leave the roving tab stop on a hidden pane                                           | src/react/focus/visibility-watch.ts:62 (watchVisibility)               |     8 |     2 | medium   |
| D22 | A visible child cannot publish geometry through a visibility-hidden shell                                                           | src/react/focus/usePublishGeometry.ts:383 (usePublishGeometry)         |     8 |     1 | medium   |
| D23 | A moved pane's old rect can be treated as current when its destination has no drawn frame                                           | src/react/focus/useGeometrySource.ts:217 (useGeometrySource)           |     8 |     1 | medium   |
| D24 | A one-axis sticky correction picks up movement on the other axis under skew                                                         | src/react/focus/usePublishGeometry.ts:522 (usePublishGeometry)         |     9 |     3 | low      |
| D25 | An unchanged flow element can become a pane without being observed for resizes                                                      | src/react/focus/useFlowGeometry.ts:234 (measureChildren)               |     9 |     1 | low      |
| D26 | Container-query visibility changes can leave the roving tab stop stale                                                              | src/react/focus/visibility-watch.ts:55 (watchVisibility.follow)        |     9 |     1 | medium   |
| D27 | A DOM-only transform between a layout shell and its slot is missing from the focus rect                                             | src/react/focus/usePublishGeometry.ts:508 (usePublishGeometry)         |     9 |     1 | medium   |
| D28 | A display:contents flow group excludes its visible child panes from navigation                                                      | src/react/focus/useFlowGeometry.ts:127 (measure)                       |     9 |     1 | medium   |
| D29 | An empty node ID drops a pane from flow geometry                                                                                    | src/react/focus/useFlowGeometry.ts:32 (flowPaneElements)               |    10 |     1 | low      |
| D30 | A shared renderer can overwrite the frame that produced an exclusion                                                                | src/react/focus/usePublishGeometry.ts:440 (usePublishGeometry)         |    10 |     1 | medium   |
| D31 | Keyboard reorder can use a binding from an enclosing focus scope                                                                    | src/react/focus/useGeometrySource.ts:134 (allowsSiblingReorder)        |    10 |     1 | medium   |
| D32 | A placed pane's CSS-hidden shell is missed when it is rendered inside an open shadow root, so the hidden pane is treated as visible | src/react/focus/usePublishGeometry.ts:145 (scrolledSlots)              |    11 |     2 | medium   |
| D33 | Geometry subscribers are not notified when a frame becomes current while its boxes and exclusions stay the same                     | src/react/focus/useGeometrySource.ts:100 (createRegistry)              |    12 |     1 | low      |
| D34 | An escaped sticky wrapper makes fixed-pane geometry follow the settling box                                                         | src/react/focus/placement-scroll.ts:66 (placementScroll)               |    13 |     1 | low      |
| D35 | A transformed placement wrapper inside the layout scroller counts its scroll twice                                                  | src/react/focus/usePublishGeometry.ts:519 (usePublishGeometry)         |    13 |     2 | medium   |
| D36 | A positioned placement wrapper loses its inset when it has no CSS transform                                                         | src/react/focus/placement-scroll.ts:79 (placementScroll)               |    13 |     5 | medium   |
| D37 | Moving a mounted container into another document leaves its observers bound to the old window                                       | src/react/focus/usePublishGeometry.ts:253 (usePublishGeometry)         |    13 |     2 | low      |
| D38 | A sibling's class toggle can leave the focus scope without a tab stop                                                               | src/react/focus/visibility-watch.ts:23 (watchedNodes)                  |    13 |     5 | medium   |
| D39 | Flow geometry excludes a pane whose inner focus wrapper overrides inherited visibility                                              | src/react/focus/useFlowGeometry.ts:134 (useFlowGeometry)               |    14 |     1 | medium   |
| D40 | Placed geometry can use a hidden chrome copy when a visible copy occupies the same slot                                             | src/react/focus/usePublishGeometry.ts:138 (scrolledSlots)              |    14 |     2 | medium   |
| D41 | Flow geometry misses changes inside a boxless pane's shadow root                                                                    | src/react/focus/useFlowGeometry.ts:134 (useFlowGeometry)               |    14 |     1 | medium   |
| D42 | A former parent's rect still answers that the destination placed a moved pane                                                       | src/react/focus/useGeometrySource.ts:264 (useGeometrySource)           |    14 |     2 | low      |
| D43 | Flow geometry misses transform animations on ancestors                                                                              | src/react/focus/useFlowGeometry.ts:216 (useFlowGeometry)               |    15 |     2 | medium   |
| D44 | A withheld move can leave an old parent's exclusion marked undated                                                                  | src/react/focus/useGeometrySource.ts:278 (useGeometrySource.isCurrent) |    15 |     1 | medium   |
| D45 | A CSS transform on the placement slot is missing from directional focus geometry                                                    | src/react/focus/placement-scroll.ts:64 (placementScroll)               |    17 |     1 | medium   |
| D46 | A mounted zero-size flow copy cannot cancel another view's exclusion                                                                | src/react/focus/useFlowGeometry.ts:143 (useFlowGeometry)               |    17 |     1 | low      |
| D47 | Descendant changes inside a sibling can hide a pane without triggering an update                                                    | src/react/focus/surroundings.ts:17 (watchSurroundings)                 |    18 |     5 | medium   |
| D48 | A placed descendant can grab a slot above its actual container when the shell has been portaled                                     | src/react/focus/placement-scroll.ts:118 (placementSlotBox)             |    18 |     1 | low      |
| D49 | Flow geometry misses ancestor resizes that reposition fixed-size panes                                                              | src/react/focus/useFlowGeometry.ts:231 (useFlowGeometry)               |    18 |     1 | medium   |
| D50 | A layout scroller offsets an absolute slot that escapes its scrolling                                                               | src/react/focus/usePublishGeometry.ts:424 (usePublishGeometry)         |    18 |     2 | medium   |
| D51 | A shadow slot change leaves visibility observing the old query container                                                            | src/react/focus/visibility-watch.ts:104 (watchVisibility)              |    18 |     1 | medium   |
| D52 | Directional focus in one view can use pane positions from a different focus scope                                                   | src/react/focus/useGeometrySource.ts:270 (useGeometrySource.rectOf)    |    18 |     2 | medium   |
| D53 | A visibility-only hover rule can strand the sole tab stop                                                                           | src/react/focus/visibility-watch.ts:153 (watchVisibility)              |    18 |     2 | medium   |
| D54 | Fixed placement slots inherit the shell's origin even when fixed to the viewport                                                    | src/react/focus/placement-scroll.ts:94 (placementScroll)               |    19 |     3 | medium   |
| D55 | A placed shell loses its own scroll when an outer element supplies scrollRef                                                        | src/react/focus/usePublishGeometry.ts:425 (usePublishGeometry)         |    19 |     1 | medium   |
| D56 | Flow geometry can retain old coordinates after a stylesheet edit                                                                    | src/react/focus/useFlowGeometry.ts:231 (useFlowGeometry)               |    19 |     1 | low      |
| D57 | A duplicate renderer can keep a pane's rectangle suppressed after the preferred view stops drawing it                               | src/react/focus/useFlowGeometry.ts:164 (useFlowGeometry)               |    20 |     1 | medium   |
| D58 | Flow pane rectangles keep their old positions after an adjacent toolbar finishes animating                                          | src/react/focus/useFlowGeometry.ts:233 (useFlowGeometry)               |    20 |     1 | low      |
| D59 | A container query inside an overlay can hide a pane without updating focus visibility                                               | src/react/focus/visibility-watch.ts:30 (sizedAncestors)                |    20 |     1 | low      |
| D60 | Nested renderers of the same pane reverse which rect wins during refresh                                                            | src/react/focus/usePublishGeometry.ts:430 (usePublishGeometry)         |    21 |     1 | medium   |
| D61 | Native checkbox changes can leave the roving tab stop on a hidden pane                                                              | src/react/focus/visibility-watch.ts:153 (watchVisibility)              |    21 |     2 | medium   |
| D62 | A pane that becomes visible at animation start can remain geometrically unplaced                                                    | src/react/focus/usePublishGeometry.ts:240 (usePublishGeometry)         |    21 |     1 | medium   |
| D63 | A resized positioning wrapper can leave placed pane geometry stale                                                                  | src/react/focus/usePublishGeometry.ts:479 (usePublishGeometry)         |    21 |     1 | medium   |
| D64 | Flow geometry can publish the coordinates of an inner pane wrapper                                                                  | src/react/focus/useFlowGeometry.ts:197 (useFlowGeometry)               |    22 |     1 | medium   |
| D65 | Text-node edits can hide a pane without refreshing its tab stop                                                                     | src/react/focus/surroundings.ts:3 (CONTENTS)                           |    22 |     1 | low      |
