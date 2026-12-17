# dnd_2: saturation

Repeated blind reviews of the area `dnd_2` (18 files, 1131 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D116 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.33. `skulkr scour report dnd_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  12 |       13 |  13 |   0 |          – |      – |        – | $0.60 |    $0.05 |     3.3 |
|   2 | codex  |       10 |   4 |       17 |  11 |   6 |       22.0 |    5.0 |    22.9% | $0.55 |    $0.07 |     2.8 |
|   3 | codex  |        9 |   2 |       19 |   9 |   7 |       22.9 |    3.9 |    15.8% | $0.52 |    $0.09 |     2.4 |
|   4 | codex  |        9 |   2 |       22 |  12 |   4 |       35.5 |   13.5 |    23.9% | $0.54 |    $0.10 |     2.6 |
|   5 | codex  |        8 |   1 |       23 |  12 |   3 |       42.2 |   19.2 |    21.8% | $0.51 |    $0.12 |     2.5 |
|   6 | codex  |        7 |   2 |       27 |  16 |   3 |       62.6 |   35.6 |    27.6% | $0.54 |    $0.12 |     2.9 |
|   7 | codex  |        9 |   5 |       32 |  21 |   3 |       95.0 |   63.0 |    33.4% | $0.59 |    $0.12 |     3.7 |
|   8 | codex  |        6 |   2 |       34 |  22 |   4 |       86.9 |   52.9 |    32.7% | $0.56 |    $0.13 |     3.2 |
|   9 | codex  |        6 |   2 |       36 |  23 |   4 |       94.8 |   58.8 |    31.9% | $0.64 |    $0.14 |     3.2 |
|  10 | codex  |        7 |   2 |       38 |  23 |   5 |       85.6 |   47.6 |    29.3% | $0.62 |    $0.15 |     3.1 |
|  11 | codex  |        7 |   5 |       43 |  28 |   5 |      114.3 |   71.3 |    33.4% | $0.39 |    $0.14 |     2.2 |
|  12 | codex  |        8 |   1 |       44 |  27 |   7 |       91.7 |   47.7 |    30.3% | $0.47 |    $0.15 |     2.6 |
|  13 | codex  |        7 |   0 |       44 |  25 |   7 |       85.2 |   41.2 |    26.5% | $0.45 |    $0.16 |     2.8 |
|  14 | codex  |        5 |   2 |       46 |  27 |   7 |       94.4 |   48.4 |    27.9% | $0.38 |    $0.16 |     1.9 |
|  15 | codex  |        7 |   1 |       47 |  27 |   8 |       89.5 |   42.5 |    27.0% | $0.43 |    $0.17 |     2.9 |
|  16 | codex  |        5 |   1 |       48 |  28 |   7 |      100.5 |   52.5 |    27.4% | $0.41 |    $0.17 |     2.3 |
|  17 | codex  |        7 |   1 |       49 |  29 |   6 |      115.0 |   66.0 |    27.7% | $0.51 |    $0.18 |     2.7 |
|  18 | codex  |        8 |   1 |       50 |  29 |   7 |      106.7 |   56.7 |    26.9% | $0.48 |    $0.18 |     3.0 |
|  19 | codex  |        6 |   2 |       52 |  31 |   6 |      127.9 |   75.9 |    27.8% | $0.49 |    $0.19 |     2.6 |
|  20 | codex  |        6 |   3 |       55 |  34 |   6 |      146.5 |   91.5 |    29.5% | $0.52 |    $0.19 |     2.9 |
|  21 | codex  |        8 |   4 |       59 |  36 |   8 |      136.1 |   77.1 |    29.3% | $0.50 |    $0.18 |     3.0 |
|  22 | codex  |        7 |   1 |       60 |  35 |   9 |      125.0 |   65.0 |    27.3% | $0.52 |    $0.19 |     2.9 |
|  23 | codex  |       10 |   9 |       69 |  44 |   9 |      171.9 |  102.9 |    32.0% | $0.50 |    $0.17 |     2.6 |
|  24 | codex  |        9 |   4 |       73 |  43 |  14 |      136.3 |   63.3 |    28.8% | $0.58 |    $0.17 |     3.2 |
|  25 | codex  |        7 |   0 |       73 |  41 |  12 |      140.2 |   67.2 |    26.3% | $0.54 |    $0.18 |     3.4 |
|  26 | codex  |        6 |   0 |       73 |  39 |  13 |      129.3 |   56.3 |    24.0% | $0.55 |    $0.18 |     3.0 |
|  27 | codex  |        8 |   0 |       73 |  38 |  12 |      130.9 |   57.9 |    22.3% | $0.40 |    $0.19 |     2.0 |
|  28 | codex  |        6 |   5 |       78 |  43 |  12 |      152.3 |   74.3 |    24.5% | $0.61 |    $0.18 |     3.2 |
|  29 | codex  |        7 |   5 |       83 |  47 |  13 |      165.0 |   82.0 |    25.7% | $0.68 |    $0.18 |     3.8 |
|  30 | codex  |        6 |   2 |       85 |  47 |  14 |      161.3 |   76.3 |    24.9% | $0.58 |    $0.18 |     2.8 |
|  31 | codex  |        7 |   2 |       87 |  47 |  15 |      158.3 |   71.3 |    24.0% | $0.59 |    $0.19 |     3.4 |
|  32 | codex  |        8 |   3 |       90 |  47 |  17 |      152.9 |   62.9 |    22.8% | $0.55 |    $0.19 |     2.7 |
|  33 | codex  |        7 |   2 |       92 |  49 |  14 |      175.2 |   83.2 |    23.1% | $0.70 |    $0.19 |     3.9 |
|  34 | codex  |        7 |   5 |       97 |  54 |  14 |      198.1 |  101.1 |    24.7% | $0.64 |    $0.19 |     3.2 |
|  35 | codex  |        9 |   3 |      100 |  52 |  19 |      169.1 |   69.1 |    22.7% | $0.49 |    $0.19 |     2.2 |
|  36 | codex  |        8 |   1 |      101 |  51 |  18 |      171.2 |   70.2 |    21.5% | $0.62 |    $0.19 |     2.8 |
|  37 | codex  |        8 |   6 |      107 |  57 |  18 |      194.8 |   87.8 |    23.3% | $0.52 |    $0.18 |     3.1 |
|  38 | codex  |        8 |   1 |      108 |  53 |  23 |      167.5 |   59.5 |    20.9% | $0.51 |    $0.19 |     2.4 |
|  39 | codex  |        8 |   6 |      114 |  59 |  23 |      187.7 |   73.7 |    22.6% | $0.74 |    $0.18 |     3.8 |
|  40 | codex  |        7 |   3 |      117 |  60 |  25 |      187.2 |   70.2 |    22.3% | $0.67 |    $0.19 |     3.5 |
|  41 | codex  |        7 |   4 |      121 |  64 |  24 |      204.3 |   83.3 |    23.3% | $0.63 |    $0.18 |     3.0 |
|  42 | codex  |        9 |   2 |      123 |  62 |  28 |      190.0 |   67.0 |    21.7% | $0.65 |    $0.19 |     3.0 |
|  43 | codex  |        9 |   2 |      125 |  63 |  26 |      199.6 |   74.6 |    21.5% | $0.82 |    $0.19 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       32.1 |   12.1 |    23.3% |       – |
| all sources | Chao2     |        46 |      132 |       43.0 |   71.3 |    20.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                             | where                                                                 | first | codex | severity |
|------|----------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1   | Child rectangle measurement runs from a core module                                                                                                | src/dnd/insertionIndex.ts:38 (childRectsForContainer)                 |     1 |    43 | medium   |
| D2   | A wrapping split can fail after the split has already committed                                                                                    | src/dnd/structuralDrop.ts:65 (dropSplit)                              |     6 |     1 | medium   |
| D3   | An armed touch hold blocks independent touches from scrolling                                                                                      | src/dnd/touchHold-dom.ts:4 (onTouchMove)                              |     4 |     1 | low      |
| D4   | Mutating a zero edge-scroll result changes future calls                                                                                            | src/dnd/edgeScroll.ts:20 (ZERO)                                       |     – |     0 | low      |
| D5   | A public child rectangle helper returns grandchildren for ordinary markup                                                                          | src/dnd/insertionIndex.ts:42 (childRectsForContainer)                 |     – |     0 | low      |
| D6   | Controlled cross-parent proposals depend on the first host callback's mutations                                                                    | src/dnd/controlledOrder.ts:58 (commitControlled)                      |     – |     0 | low      |
| D7   | The midpoint API's types accept bounds missing the fields the selected axis reads                                                                  | src/dnd/insertionIndex.ts:16 (insertionIndexByMidpoint)               |     6 |     1 | low      |
| D8   | After a raise reorders a strip, midpoint insertion can skip the first visible slot                                                                 | src/dnd/insertionIndex.ts:22 (insertionIndexByMidpoint)               |     – |     0 | medium   |
| D9   | A controlled drag-out shifts a surviving pinned sibling away from its held slot                                                                    | src/dnd/controlledOrder.ts:48 (commitControlled)                      |     1 |     5 | medium   |
| D10  | A touch drag loses its scroll guard when child chrome stops touchmove propagation                                                                  | src/dnd/touchHold-dom.ts:23 (retainTouchMoveGuard)                    |     1 |     1 | medium   |
| D11  | A split with drop.wrap places the wrapper in the source's old container                                                                            | src/dnd/structuralDrop.ts:82 (wrapInPlace)                            |     1 |     4 | high     |
| D12  | Drop intent resolution allows stacking or splitting a pane that is already covered                                                                 | src/dnd/dropIntent.ts:59 (resolveDropIntent)                          |     1 |     2 | medium   |
| D13  | Seam lookup maps to the wrong child when paint order differs from store order                                                                      | src/dnd/seamIndex.ts:73 (visibleSeamOf)                               |     1 |     1 | medium   |
| D14  | A container that stops being a stack still tears and docks panes as a stack                                                                        | src/dnd/DragEngine/tree.ts:35 (tearStrategyFor), :50 (dockingFromFor) |     1 |     4 | medium   |
| D15  | A strategy change mid-drag applies stale wrap rules at release                                                                                     | src/dnd/DragEngine/tree.ts:67 (wraps)                                 |     1 |     1 | medium   |
| D16  | A ceded split uses the pane or band measured before auto-scroll                                                                                    | src/dnd/DragEngine/targets.ts:103 (candidateFor)                      |     1 |     1 | low      |
| D17  | Split drops ignore the axis override DragEngineOptions documents                                                                                   | src/dnd/DragEngine/types.ts:147 (DragEngineOptions)                   |     1 |     4 | low      |
| D18  | Walking the parent chain during a staggered publish can loop forever and hang the drag                                                             | src/dnd/DragEngine/tree.ts:13 (isWithin)                              |     1 |     3 | high     |
| D19  | Midpoint insertion into a multi-row CSS grid ignores the cursor's row                                                                              | src/dnd/insertionIndex.ts:23 (insertionIndexByMidpoint)               |     1 |     3 | medium   |
| D20  | The controlled order callback can be sent to the source's previous parent                                                                          | src/dnd/controlledOrder.ts:40 (commitControlled)                      |     1 |     3 | medium   |
| D21  | A stacked target registration keeps its split routing after its resolver is replaced                                                               | src/dnd/DragEngine/targets.ts:17 (mergedTarget)                       |     2 |     1 | medium   |
| D22  | A frame callback that runs inline can overwrite the handle of the frame request deferred after it                                                  | src/dnd/DragEngine/samples.ts:61 (SampleQueue.request)                |     2 |     2 | low      |
| D23  | Auto-scroll stops when the cursor moves past the edge of the registered target                                                                     | src/dnd/DragEngine/targets.ts:68 (hitTargetAt)                        |     2 |     2 | medium   |
| D24  | Wrapping a pane dropped on a split gives it different size constraints from the ones the live preview showed                                       | src/dnd/structuralDrop.ts:69 (dropSplit)                              |     2 |     1 | medium   |
| D25  | Drop intent resolution in a flow grid uses first-row seams for drops in later rows                                                                 | src/dnd/dropIntent.ts:50 (resolveDropIntent)                          |     3 |     1 | medium   |
| D26  | A clipped drop target's bounds give tear-outs the wrong local origin                                                                               | src/dnd/DragEngine/types.ts:83 (DropTarget.bounds)                    |     3 |     1 | medium   |
| D27  | A drop onto a pinned slot reports one insertion index to the public API and uses another, so callers see two conflicting indices for the same drop | src/dnd/DragEngine/targets.ts:116 (candidateFor)                      |     4 |     1 | low      |
| D28  | A destination that has just become a cycle still shows an accepted hover until the store publishes the change                                      | src/dnd/DragEngine/tree.ts:13 (isWithin)                              |     4 |     1 | medium   |
| D29  | A two-child horizontal flow is read as vertical, so reorder hit-testing uses the wrong axis                                                        | src/dnd/insertionIndex.ts:67 (axisFromRects)                          |     5 |     1 | medium   |
| D30  | Edge scrolling keeps scheduling frames after a scroller stops moving                                                                               | src/dnd/DragEngine.ts:482 (autoScroll)                                |     – |     0 | low      |
| D31  | Pin-adjusted hover seams lose the requested slot around hidden siblings                                                                            | src/dnd/DragEngine.ts:662 (landingIndex)                              |     – |     0 | low      |
| D32  | A stack can cede a split drop to an unrelated overlapping container                                                                                | src/dnd/DragEngine.ts:431 (sample)                                    |     – |     0 | medium   |
| D33  | During throttled publication, a drop seam can commit the pane on the wrong side of its target                                                      | src/dnd/DragEngine/tree.ts:117 (orderIndexFor)                        |     6 |     3 | medium   |
| D34  | Replacing a stack's seam resolver also drops the stack body's handoff, so the body no longer passes the drop on                                    | src/dnd/DragEngine/targets.ts:19 (mergedTarget)                       |     6 |     3 | medium   |
| D35  | Midpoint insertion in a right-to-left flow reads rows in the wrong direction                                                                       | src/dnd/insertionIndex.ts:29 (insertionIndexByMidpoint)               |     7 |     1 | medium   |
| D36  | An implicit append preview can place a pane after a pinned last sibling                                                                            | src/dnd/DragEngine/targets.ts:114 (candidateFor)                      |     7 |     1 | medium   |
| D37  | Capacity checks admit one visible child too many while publication is delayed                                                                      | src/dnd/acceptsConfig.ts:53 (acceptsConfigAdmits)                     |     7 |     1 | medium   |
| D38  | A controlled grid reorder leaves the dragged child's fixed cell placement in place                                                                 | src/dnd/controlledOrder.ts:65 (commitControlled)                      |     7 |     2 | medium   |
| D39  | A split wrapper can apply its rotation to the pane twice                                                                                           | src/dnd/structuralDrop.ts:98 (wrapInPlace)                            |     7 |     1 | low      |
| D40  | A store node with no registered drop target keeps claiming hover, which blocks its live parent from receiving the drop                             | src/dnd/DragEngine/targets.ts:70 (hitTargetAt)                        |     8 |     1 | medium   |
| D41  | Docking onto a tab can dissolve the destination container partway through the drop, which leaves the drop half-applied                             | src/dnd/DragEngine/tree.ts:45 (dockingFromFor)                        |     8 |     1 | medium   |
| D42  | A hidden pinned child makes an empty target advertise a visible seam that does not exist                                                           | src/dnd/seamIndex.ts:49 (seamOfOrderIndex)                            |     9 |     1 | low      |
| D43  | A lock installed on the new split wrapper can leave the wrapper empty after the drop                                                               | src/dnd/structuralDrop.ts:114 (wrapInPlace)                           |     9 |     2 | medium   |
| D44  | Auto-scroll stops when the pointer overshoots two edges of the scroller at once                                                                    | src/dnd/DragEngine/targets.ts:141 (scrollStepFor)                     |    10 |     1 | low      |
| D45  | A headless inner target cannot cede the drop to its enclosing target at the default depth                                                          | src/dnd/DragEngine/targets.ts:80 (hitTargetAt)                        |    10 |     1 | low      |
| D46  | Kind-based drop admission checks a stale node kind while publication is throttled                                                                  | src/dnd/acceptsConfig.ts:43 (acceptsConfigAdmits)                     |    11 |     2 | medium   |
| D47  | A pinned hover converts its landing index to a seam against a different visibility snapshot than the one it was computed from                      | src/dnd/seamIndex.ts:53 (seamOfOrderIndex)                            |    11 |     3 | medium   |
| D48  | A one-child horizontal CSS flow is treated as vertical, so insertion uses the vertical midpoint                                                    | src/dnd/insertionIndex.ts:73 (axisFromRects)                          |    11 |     1 | medium   |
| D49  | Hold-to-drag touchmove claims are installed on the wrong window when the content is inside an iframe                                               | src/dnd/touchHold-dom.ts:21 (retainTouchMoveGuard)                    |    11 |     3 | medium   |
| D50  | Hover can expose an insertIndex even when the target has no positional resolver                                                                    | src/dnd/DragEngine/types.ts:38 (DragState.hover.insertIndex)          |    11 |     1 | low      |
| D51  | The controlled order commit callback does not carry a dock's placement and size changes, so they are lost                                          | src/dnd/controlledOrder.ts:23 (ChildOrderCommit)                      |    12 |     3 | medium   |
| D52  | A resize lock added during a stack drop can leave floating placement stranded on the tab                                                           | src/dnd/structuralDrop.ts:27 (dropStack)                              |    14 |     3 | medium   |
| D53  | Re-registering a target on a new element keeps the merged target scrolling the previous element                                                    | src/dnd/DragEngine/targets.ts:36 (mergedTarget)                       |    14 |     1 | medium   |
| D54  | Split-wrapping a floating pane that sits in a tear-enabled stack skips the docking cleanup, so its floating state is left behind                   | src/dnd/structuralDrop.ts:126 (wrapInPlace)                           |    15 |     1 | medium   |
| D55  | Live reorder previews move a pinned pane out of its held slot                                                                                      | src/dnd/DragEngine/tree.ts:115 (landingIndexFor)                      |    16 |     1 | medium   |
| D56  | A controlled destination's proposed child order includes IDs that the completed move would remove                                                  | src/dnd/controlledOrder.ts:66 (commitControlled)                      |    17 |     3 | medium   |
| D57  | A target that resolves drop intent can still fall through to the legacy insertion callback                                                         | src/dnd/DragEngine/targets.ts:123 (candidateFor)                      |    18 |     1 | low      |
| D58  | Split docking copies a floating pane's size onto the permanent stack wrapper it creates                                                            | src/dnd/structuralDrop.ts:143 (wrapInPlace)                           |    19 |     1 | medium   |
| D59  | A drop target's bounds can be measured twice within one scrolling hover sample                                                                     | src/dnd/DragEngine/types.ts:79 (DropTarget)                           |    19 |     1 | low      |
| D60  | A controlled cross-parent drop leaves the moved node pinned at the index it held in its old parent                                                 | src/dnd/controlledOrder.ts:103 (commitControlled)                     |    20 |     3 | medium   |
| D61  | The pinned hover seam can show the opposite side of the pin from where the drop lands                                                              | src/dnd/DragEngine/tree.ts:116 (landingPreviewFor)                    |    20 |     2 | medium   |
| D62  | The headless drop target example in the README fails to typecheck against DropTarget.bounds                                                        | src/dnd/DragEngine/types.ts:85 (DropTarget.bounds)                    |    20 |     1 | low      |
| D63  | When the drawn anchor child disappears, mapping a visible seam back to an order index lets the drop cross hidden children                          | src/dnd/seamIndex.ts:43 (orderIndexOfVisibleSeam)                     |    21 |     2 | low      |
| D64  | After the split commits, the wrapper's registration listener can remove the new split wrapper                                                      | src/dnd/structuralDrop.ts:149 (wrapInPlace)                           |    21 |     2 | medium   |
| D65  | A split can commit in a different container while still using the original container's configuration                                               | src/dnd/structuralDrop.ts:110 (dropSplit)                             |    21 |     1 | medium   |
| D66  | A tiled pane is wrongly refused as a floating dock transfer                                                                                        | src/dnd/DragEngine/tree.ts:94 (sourceFloatStrategy)                   |    21 |     1 | medium   |
| D67  | In a centered CSS grid, a shorter child's vertical offset makes axis detection read a row as a column, so row drops are treated as column drops    | src/dnd/insertionIndex.ts:74 (axisFromRects)                          |    22 |     1 | medium   |
| D68  | A split can commit even though the target has changed its acceptance policy since the drop was accepted                                            | src/dnd/structuralDrop.ts:114 (dropSplit)                             |    23 |     4 | medium   |
| D69  | A stack drop can commit even though the target has changed its acceptance policy since the drop was accepted                                       | src/dnd/structuralDrop.ts:30 (dropStack)                              |    23 |     2 | medium   |
| D70  | Concurrent drag engines share one refusal-trace history, so one engine's refusals affect another's traces                                          | src/dnd/reject-trace.ts:3 (traceReject)                               |    23 |     5 | low      |
| D71  | A controlled ancestor's child order can be rewritten without its order callback being invoked                                                      | src/dnd/controlledOrder.ts:33 (controlsDeparture)                     |    23 |     1 | medium   |
| D72  | When the destination has no pins, hover reports the seam computed before pruning                                                                   | src/dnd/DragEngine/tree.ts:136 (landingPreviewFor)                    |    23 |     4 | medium   |
| D73  | If transaction.begin moves the tab, a docked stack drop follows it into a different container                                                      | src/dnd/structuralDrop.ts:23 (dropStack)                              |    23 |     3 | medium   |
| D74  | A registered node that has lost its container capability keeps claiming hover and blocks its enclosing drop target                                 | src/dnd/DragEngine/targets.ts:70 (hitTargetAt)                        |    23 |     1 | medium   |
| D75  | Split creation uses stale wrapper and inherited settings after transaction.begin                                                                   | src/dnd/structuralDrop.ts:86 (dropSplit)                              |    23 |     4 | medium   |
| D76  | The midpoint helper accepts bounds for the wrong axis                                                                                              | src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)               |    23 |     4 | low      |
| D77  | A stack whose seam resolver is overridden keeps ceding its hover to the parent                                                                     | src/dnd/DragEngine/targets.ts:17 (mergedTarget)                       |    24 |     3 | medium   |
| D78  | Structural docking can release the same floating child twice                                                                                       | src/dnd/structuralDrop.ts:34 (dropStack and dropSplit)                |    24 |     2 | medium   |
| D79  | Controlled order callbacks can assign the same surviving pane to two parents                                                                       | src/dnd/controlledOrder.ts:94 (commitControlled)                      |    24 |     1 | medium   |
| D80  | A registered descendant stays a drop target after its ancestor is hidden                                                                           | src/dnd/DragEngine/targets.ts:70 (hitTargetAt)                        |    24 |     2 | medium   |
| D81  | When a later target layer is present, mergedTarget discards optional geometry that an earlier layer supplied                                       | src/dnd/DragEngine/targets.ts:59 (mergedTarget)                       |    28 |     4 | medium   |
| D82  | A stack drop can pass the live tear policy and still be committed as a plain move instead of a stack drop                                          | src/dnd/structuralDrop.ts:59 (dropStack)                              |    28 |     5 | medium   |
| D83  | Tear detection treats a flow container as if it were a floating ancestor                                                                           | src/dnd/DragEngine/tree.ts:45 (tearStrategyFor)                       |    28 |     1 | medium   |
| D84  | Rejection tracing keeps a separate entry for every distinct changing diagnostic, so its retained history grows without bound                       | src/dnd/reject-trace.ts:11 (traceReject)                              |    28 |     3 | low      |
| D85  | Structural drops within the same parent skip the configured child-count limit                                                                      | src/dnd/acceptsConfig.ts:55 (acceptsConfigAdmits)                     |    28 |     2 | low      |
| D86  | An inactive target registration supplies the drop resolver used for the active document's merged target                                            | src/dnd/DragEngine/targets.ts:17 (mergedTarget)                       |    29 |     3 | medium   |
| D87  | The controlled source callback loses the destination seam                                                                                          | src/dnd/controlledOrder.ts:112 (commitControlled)                     |    29 |     2 | medium   |
| D88  | A zero-width strip pane can capture a structural drop                                                                                              | src/dnd/dropIntent.ts:66 (resolveDropIntent)                          |    29 |     1 | low      |
| D89  | Kind rejection rebuilds the full allowed-kind list on every hover sample, which is wasted work on the hot path                                     | src/dnd/acceptsConfig.ts:46 (acceptsConfigAdmits)                     |    29 |     1 | low      |
| D90  | Rejection-trace deduplication keeps entries for targets the drag has left until the drag ends                                                      | src/dnd/reject-trace.ts:10 (traceReject)                              |    29 |     2 | low      |
| D91  | A controlled destination's order callback is offered a child order for a group that the drop will dissolve                                         | src/dnd/controlledOrder.ts:120 (commitControlled)                     |    30 |     5 | medium   |
| D92  | Hover hit-testing walks ancestor visibility before using bounds to rule out targets, which wastes work on every hover sample                       | src/dnd/DragEngine/targets.ts:107 (hitTargetAt)                       |    30 |     1 | low      |
| D93  | A split wrapper ID callback can redirect an already-admitted split so it commits under a different parent                                          | src/dnd/structuralDrop.ts:157 (dropSplit)                             |    31 |     3 | medium   |
| D94  | A ceding stack can turn its own explicit rejection into a split on the enclosing target                                                            | src/dnd/DragEngine/targets.ts:117 (hitTargetAt)                       |    31 |     1 | medium   |
| D95  | An inner stack's hit-test resolves the same pointer sample twice                                                                                   | src/dnd/DragEngine/targets.ts:117 (hitTargetAt)                       |    32 |     1 | low      |
| D96  | A full-width first grid row makes axis detection choose the wrong axis, so drag seams run the wrong way                                            | src/dnd/insertionIndex.ts:91 (axisFromRects)                          |    32 |     1 | medium   |
| D97  | Rejection-trace entries are not cleared at drag teardown and carry over into later drags                                                           | src/dnd/reject-trace.ts:8 (traceReject)                               |    32 |     1 | low      |
| D98  | Checking a nested target's branch visibility rebuilds its ancestor list each time, so the work grows quadratically with nesting depth              | src/dnd/DragEngine/tree.ts:17 (dropBranchVisible)                     |    33 |     1 | low      |
| D99  | Geometry harvesting picks up children from nested stores that reuse the same container ID                                                          | src/dnd/insertionIndex.ts:57 (childElementsForContainer)              |    33 |     1 | low      |
| D100 | Paint-stack hit testing reads the DOM outside a DOM adapter                                                                                        | src/dnd/paint-stack.ts:12 (topmostAt)                                 |    34 |    10 | medium   |
| D101 | A pane that starts floating during stack-drop admission keeps its old floating placement after the drop                                            | src/dnd/structuralDrop.ts:59 (dropStack)                              |    34 |     2 | medium   |
| D102 | Equal-depth targets in mixed shadow roots lose their paint order in hit testing                                                                    | src/dnd/paint-stack.ts:26 (topmostAt)                                 |    34 |     3 | medium   |
| D103 | A tear ignores the target resolver's explicit rejection                                                                                            | src/dnd/DragEngine/targets.ts:196 (candidateFor)                      |    34 |     1 | medium   |
| D104 | Split docking can use the source parent's previous strategy instead of its current one                                                             | src/dnd/structuralDrop.ts:137 (dropSplit)                             |    34 |     3 | medium   |
| D105 | Editing a reused accepts.kinds array in place leaves the old kind allowlist active                                                                 | src/dnd/acceptsConfig.ts:9 (permitsKind)                              |    35 |     2 | medium   |
| D106 | A headless drop target with zero-area bounds can steal the hover                                                                                   | src/dnd/DragEngine/targets.ts:105 (contains)                          |    35 |     2 | low      |
| D107 | A split can wrap a source that already has the requested strategy                                                                                  | src/dnd/structuralDrop.ts:156 (dropSplit)                             |    35 |     1 | low      |
| D108 | Insertion hover counts a visible group that the drop will dissolve even though its promoted survivor is hidden, so the previewed seam is wrong     | src/dnd/DragEngine/tree.ts:156 (landingPreviewFor)                    |    36 |     1 | medium   |
| D109 | Controlled drop callbacks can commit only half of a cross-parent transfer                                                                          | src/dnd/controlledOrder.ts:143 (commitControlled)                     |    37 |     2 | medium   |
| D110 | The controlled-drop replay example treats a settled index as a pre-removal index                                                                   | src/dnd/controlledOrder.ts:141 (commitControlled)                     |    37 |     3 | medium   |
| D111 | Tear and dock read the outer container's config for a wrapped stack instead of the stack's own                                                     | src/dnd/DragEngine/tree.ts:57 (tearStrategyFor)                       |    37 |     2 | medium   |
| D112 | Paint-order hit testing falls through a closed shadow root even when the target supplies its element                                               | src/dnd/paint-stack.ts:45 (topmostAt)                                 |    37 |     2 | low      |
| D113 | A split uses docking metadata from a wrapper configuration it no longer uses                                                                       | src/dnd/structuralDrop.ts:117 (dropSplit)                             |    37 |     2 | medium   |
| D114 | Split wrapper selection keeps the source strategy from before the ID callback                                                                      | src/dnd/structuralDrop.ts:92 (dropSplit)                              |    37 |     1 | medium   |
| D115 | An accept policy can change the live configuration through options that are typed readonly                                                         | src/dnd/DragEngine/types.ts:71 (AcceptContext.options)                |    38 |     1 | medium   |
| D116 | A window already floating above a wrapped stack is treated as a tab tear                                                                           | src/dnd/DragEngine/tree.ts:65 (tearStrategyFor)                       |    39 |     5 | medium   |
| D117 | Desktop icons entering a tear-enabled stack are classified as floating windows                                                                     | src/dnd/DragEngine/tree.ts:123 (sourceFloatStrategy)                  |    39 |     1 | medium   |
| D118 | A controlled transfer reports a destination that the checked move would dissolve                                                                   | src/dnd/controlledOrder.ts:138 (commitControlled)                     |    39 |     2 | medium   |
| D119 | A hand-set insertion preview that has only a cursor position always appends the pane instead of placing it at the cursor                           | src/dnd/hand-preview.ts:45 (hoverFor)                                 |    39 |     2 | medium   |
| D120 | DropTarget lets a target declare an insertion callback that its resolver makes unreachable                                                         | src/dnd/DragEngine/types.ts:115 (DropTarget)                          |    39 |     1 | low      |
| D121 | A split into a stack registered under an alias skips docking cleanup                                                                               | src/dnd/DragEngine/tree.ts:98 (splitDockingFrom)                      |    39 |     3 | medium   |
| D122 | A hand-set preview keeps every distinct split configuration it has seen until reset, so its retained state grows without bound                     | src/dnd/hand-preview.ts:85 (tryHandPreview)                           |    40 |     2 | medium   |
| D123 | Split-drop wrapper hints discard the pane's content sizing                                                                                         | src/dnd/structuralDrop.ts:60 (splitWrapperHints)                      |    40 |     1 | medium   |
| D124 | A headless stack drop can wrap a tab that already belongs to a stack in another stack                                                              | src/dnd/DragEngine/tree.ts:129 (wraps)                                |    40 |     1 | medium   |
| D125 | A tab hidden by layout can still claim headless drops because the branch visibility check does not account for it                                  | src/dnd/DragEngine/tree.ts:23 (dropBranchVisible)                     |    41 |     1 | medium   |
| D126 | The controlled drop callback can receive a child order that differs from the one the accepted trial checked                                        | src/dnd/controlledOrder.ts:130 (commitControlled)                     |    41 |     3 | medium   |
| D127 | A hand-set preview discards the incoming layout item it was given                                                                                  | src/dnd/hand-preview.ts:67 (tryHandPreview)                           |    41 |     2 | low      |
| D128 | An inactive stack configuration left on a flow container makes a transfer get treated as a tear                                                    | src/dnd/DragEngine/tree.ts:43 (dropStackSelection)                    |    41 |     1 | medium   |
| D129 | Two drop targets that share a painted element break the paint-order tie in reverse registration order, so the wrong target wins the hit test       | src/dnd/paint-stack.ts:25 (topmostAt)                                 |    42 |     1 | low      |
| D130 | A hand-set preview reuses the landing result it computed before a resize, so the preview shows stale geometry                                      | src/dnd/hand-preview.ts:85 (tryHandPreview)                           |    42 |     1 | medium   |
| D131 | A hand-set split preview can follow its onto-child after that child leaves the previewed branch, so the preview no longer matches that branch      | src/dnd/hand-preview.ts:73 (tryHandPreview)                           |    43 |     1 | medium   |
| D132 | Docking looks up the floating parent in the wrong registry, so the source's floating strategy is resolved incorrectly                              | src/dnd/DragEngine/tree.ts:119 (sourceFloatStrategy)                  |    43 |     1 | medium   |
