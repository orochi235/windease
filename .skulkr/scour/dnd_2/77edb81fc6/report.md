# dnd_2: saturation

Repeated blind reviews of the area `dnd_2` (14 files, 1131 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report dnd_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         8 |       29 |       53.6 |   24.6 |    22.1% |       – |
| all sources | Chao2     |         8 |       29 |        5.0 |   24.6 |    22.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                             | where                                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Child rectangle measurement runs from a core module                                                                                                | src/dnd/insertionIndex.ts:38 (childRectsForContainer)                 |     1 |     5 | medium   |
| D2  | A wrapping split can fail after the split has already committed                                                                                    | src/dnd/structuralDrop.ts:65 (dropSplit)                              |     – |     0 | medium   |
| D3  | An armed touch hold blocks independent touches from scrolling                                                                                      | src/dnd/touchHold-dom.ts:4 (onTouchMove)                              |     4 |     1 | low      |
| D4  | Mutating a zero edge-scroll result changes future calls                                                                                            | src/dnd/edgeScroll.ts:20 (ZERO)                                       |     – |     0 | low      |
| D5  | A public child rectangle helper returns grandchildren for ordinary markup                                                                          | src/dnd/insertionIndex.ts:42 (childRectsForContainer)                 |     – |     0 | low      |
| D6  | Controlled cross-parent proposals depend on the first host callback's mutations                                                                    | src/dnd/controlledOrder.ts:58 (commitControlled)                      |     – |     0 | low      |
| D7  | The midpoint API's types accept bounds missing the fields the selected axis reads                                                                  | src/dnd/insertionIndex.ts:16 (insertionIndexByMidpoint)               |     – |     0 | low      |
| D8  | After a raise reorders a strip, midpoint insertion can skip the first visible slot                                                                 | src/dnd/insertionIndex.ts:22 (insertionIndexByMidpoint)               |     – |     0 | medium   |
| D9  | A controlled drag-out shifts a surviving pinned sibling away from its held slot                                                                    | src/dnd/controlledOrder.ts:48 (commitControlled)                      |     1 |     5 | medium   |
| D10 | A touch drag loses its scroll guard when child chrome stops touchmove propagation                                                                  | src/dnd/touchHold-dom.ts:23 (retainTouchMoveGuard)                    |     1 |     1 | medium   |
| D11 | A split with drop.wrap places the wrapper in the source's old container                                                                            | src/dnd/structuralDrop.ts:82 (wrapInPlace)                            |     1 |     4 | high     |
| D12 | Drop intent resolution allows stacking or splitting a pane that is already covered                                                                 | src/dnd/dropIntent.ts:59 (resolveDropIntent)                          |     1 |     2 | medium   |
| D13 | Seam lookup maps to the wrong child when paint order differs from store order                                                                      | src/dnd/seamIndex.ts:73 (visibleSeamOf)                               |     1 |     1 | medium   |
| D14 | A container that stops being a stack still tears and docks panes as a stack                                                                        | src/dnd/DragEngine/tree.ts:35 (tearStrategyFor), :50 (dockingFromFor) |     1 |     4 | medium   |
| D15 | A strategy change mid-drag applies stale wrap rules at release                                                                                     | src/dnd/DragEngine/tree.ts:67 (wraps)                                 |     1 |     1 | medium   |
| D16 | A ceded split uses the pane or band measured before auto-scroll                                                                                    | src/dnd/DragEngine/targets.ts:103 (candidateFor)                      |     1 |     1 | low      |
| D17 | Split drops ignore the axis override DragEngineOptions documents                                                                                   | src/dnd/DragEngine/types.ts:147 (DragEngineOptions)                   |     1 |     4 | low      |
| D18 | Walking the parent chain during a staggered publish can loop forever and hang the drag                                                             | src/dnd/DragEngine/tree.ts:13 (isWithin)                              |     1 |     3 | high     |
| D19 | Midpoint insertion into a multi-row CSS grid ignores the cursor's row                                                                              | src/dnd/insertionIndex.ts:23 (insertionIndexByMidpoint)               |     1 |     3 | medium   |
| D20 | The controlled order callback can be sent to the source's previous parent                                                                          | src/dnd/controlledOrder.ts:40 (commitControlled)                      |     1 |     3 | medium   |
| D21 | A stacked target registration keeps its split routing after its resolver is replaced                                                               | src/dnd/DragEngine/targets.ts:17 (mergedTarget)                       |     2 |     1 | low      |
| D22 | A frame callback that runs inline can overwrite the handle of the frame request deferred after it                                                  | src/dnd/DragEngine/samples.ts:61 (SampleQueue.request)                |     2 |     2 | low      |
| D23 | Auto-scroll stops when the cursor moves past the edge of the registered target                                                                     | src/dnd/DragEngine/targets.ts:68 (hitTargetAt)                        |     2 |     2 | medium   |
| D24 | Wrapping a pane dropped on a split gives it different size constraints from the ones the live preview showed                                       | src/dnd/structuralDrop.ts:69 (dropSplit)                              |     2 |     1 | medium   |
| D25 | Drop intent resolution in a flow grid uses first-row seams for drops in later rows                                                                 | src/dnd/dropIntent.ts:50 (resolveDropIntent)                          |     3 |     1 | medium   |
| D26 | A clipped drop target's bounds give tear-outs the wrong local origin                                                                               | src/dnd/DragEngine/types.ts:83 (DropTarget.bounds)                    |     3 |     1 | medium   |
| D27 | A drop onto a pinned slot reports one insertion index to the public API and uses another, so callers see two conflicting indices for the same drop | src/dnd/DragEngine/targets.ts:116 (candidateFor)                      |     4 |     1 | low      |
| D28 | A destination that has just become a cycle still shows an accepted hover until the store publishes the change                                      | src/dnd/DragEngine/tree.ts:13 (isWithin)                              |     4 |     1 | medium   |
| D29 | A two-child horizontal flow is read as vertical, so reorder hit-testing uses the wrong axis                                                        | src/dnd/insertionIndex.ts:67 (axisFromRects)                          |     5 |     1 | medium   |
