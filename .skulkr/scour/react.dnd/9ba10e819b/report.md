# react.dnd: saturation

Repeated blind reviews of the area `react.dnd` (12 files, 1096 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.69, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.7%). The next defect should cost about $0.26. `skulkr scour report react.dnd` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       19 |  19 |       19 |  19 |   0 |          – |      – |        – | $0.23 |    $0.01 |     2.2 |
|   2 | codex  |       17 |   5 |       24 |  10 |  14 |       25.8 |    1.8 |     6.9% | $0.54 |    $0.03 |     2.1 |
|   3 | codex  |       18 |   3 |       27 |   9 |   8 |       30.4 |    3.4 |     8.7% | $0.44 |    $0.05 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       27 |       30.4 |    3.4 |     8.7% |       – |
| all sources | Chao2     |         3 |       27 |        3.0 |    3.4 |     8.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                          | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Zero-threshold drags let the release click activate controls                                                                           | src/react/dnd/pointerDrag.ts:149 (trackPress)                  |     1 |     3 | medium   |
| D2  | Replacing the provider's controller leaves a stale ghost and an active old drag                                                        | src/react/dnd/DragProvider.tsx:91 (DragProvider)               |     1 |     3 | medium   |
| D3  | Touch-enabled handles can drag even when configured to leave every touch to scrolling                                                  | src/react/dnd/useDragHandle.ts:60 (useDragHandle)              |     1 |     3 | medium   |
| D4  | The cursor ghost starts at the top-left corner for a stationary hold                                                                   | src/react/dnd/pointerDrag.ts:68 (begin)                        |     1 |     3 | medium   |
| D5  | A structured metadata title can crash the default drag overlay                                                                         | src/react/dnd/defaultDragOverlay.tsx:62 (defaultDragOverlay)   |     1 |     1 | low      |
| D6  | The final release coordinates are ignored                                                                                              | src/react/dnd/pointerDrag.ts:118 (onUp)                        |     1 |     2 | medium   |
| D7  | Escape leaves hold-drag's scroll and context-menu suppression active                                                                   | src/react/dnd/pointerDrag.ts:140 (trackPress)                  |     1 |     2 | medium   |
| D8  | Release handlers can be stranded by a child stopping propagation                                                                       | src/react/dnd/pointerDrag.ts:152 (trackPress)                  |     1 |     1 | medium   |
| D9  | A locked inner drag handle can start its ancestor's drag                                                                               | src/react/dnd/useDragHandle.ts:62 (useDragHandle)              |     1 |     3 | medium   |
| D10 | A pre-armed press can start after its provider unmounts                                                                                | src/react/dnd/pointerDrag.ts:151 (trackPress)                  |     1 |     2 | medium   |
| D11 | Rendering a drag-state consumer on the server throws                                                                                   | src/react/dnd/useDragState.ts:12 (useDragState)                |     1 |     3 | medium   |
| D12 | A custom intent cannot choose a drop in an empty container                                                                             | src/react/dnd/useDropIntentTarget.ts:133 (useDropIntentTarget) |     1 |     3 | medium   |
| D13 | A split preview hit-tests against pre-scroll screen coordinates                                                                        | src/react/dnd/useDropIntentTarget.ts:126 (useDropIntentTarget) |     1 |     2 | medium   |
| D14 | A stable drop-target ref stays registered to an old element                                                                            | src/react/dnd/useDropTarget.ts:51 (useDropTarget)              |     1 |     3 | medium   |
| D15 | Element-only split previews can also reflow a grid as an insertion                                                                     | src/react/dnd/useDropPreview.ts:75 (useDropPreview)            |     1 |     2 | medium   |
| D16 | Reorder setup blocks native drags even outside a marked grip                                                                           | src/react/dnd/useReorderSources.ts:110 (useReorderSources)     |     1 |     1 | medium   |
| D17 | Hidden stack children can remain selected in the tab model                                                                             | src/react/dnd/useStack.ts:59 (useStack)                        |     1 |     3 | medium   |
| D18 | Zoomed stacks report a different active child from the one they show                                                                   | src/react/dnd/useStack.ts:59 (useStack)                        |     1 |     3 | medium   |
| D19 | A custom overlay is not positioned by the provider                                                                                     | src/react/dnd/defaultDragOverlay.tsx:21 (DragOverlayRenderer)  |     1 |     1 | low      |
| D20 | Reorder children still start touch drags when touchScroll is enabled                                                                   | src/react/dnd/useReorderSources.ts:93 (useReorderSources)      |     2 |     2 | medium   |
| D21 | useDropIntentTarget stays attached to the old element after its ref's current changes                                                  | src/react/dnd/useDropIntentTarget.ts:103 (useDropIntentTarget) |     2 |     2 | medium   |
| D22 | Stack previews move siblings as if the source were being inserted                                                                      | src/react/dnd/useDropPreview.ts:79 (useDropPreview)            |     2 |     2 | medium   |
| D23 | A hidden first tab makes useStack lose the visible tab band                                                                            | src/react/dnd/useStack.ts:55 (useStack)                        |     2 |     1 | medium   |
| D24 | A canceled press can finish another pointer's drag of the same node                                                                    | src/react/dnd/pointerDrag.ts:60 (trackPress)                   |     2 |     1 | medium   |
| D25 | An empty title leaves the default drag ghost with no label                                                                             | src/react/dnd/defaultDragOverlay.tsx:62 (defaultDragOverlay)   |     3 |     1 | low      |
| D26 | Insertion geometry is read live during the drag, so the seam a drop resolves to depends on which direction the pointer approached from | src/react/dnd/useDropIntentTarget.ts:123 (useDropIntentTarget) |     3 |     1 | medium   |
| D27 | A custom grip built with the hook can let the browser's native drag and drop take over the gesture                                     | src/react/dnd/useDragHandle.ts:74 (useDragHandle)              |     3 |     1 | medium   |
