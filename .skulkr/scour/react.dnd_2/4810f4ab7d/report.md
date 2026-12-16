# react.dnd_2: saturation

Repeated blind reviews of the area `react.dnd_2` (5 files, 1150 lines) at the frozen commit
`4810f4ab7d`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report react.dnd_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.51 |    $0.09 |     3.0 |
|   2 | codex  |        7 |   5 |       11 |   9 |   2 |       21.1 |   10.1 |    47.9% | $0.56 |    $0.10 |     2.9 |
|   3 | codex  |        8 |   3 |       14 |   8 |   5 |       18.3 |    4.3 |    23.4% | $0.73 |    $0.13 |     4.2 |
|   4 | codex  |        7 |   2 |       16 |   9 |   2 |       31.2 |   15.2 |    28.0% | $0.54 |    $0.15 |     3.2 |
|   5 | codex  |        8 |   2 |       18 |  10 |   2 |       38.0 |   20.0 |    25.3% | $0.79 |    $0.17 |     4.3 |
|   6 | codex  |        9 |   1 |       19 |   9 |   2 |       35.9 |   16.9 |    18.4% | $0.55 |    $0.19 |     3.1 |
|   7 | codex  |        6 |   6 |       25 |  15 |   2 |       73.2 |   48.2 |    28.2% | $0.53 |    $0.17 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        6 |          – |      – |        – |       – |
| all sources | Chao2     |        27 |       99 |        7.0 |   94.3 |    34.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A custom intent cannot choose a drop in an empty container                                                                             | src/react/dnd/useDropIntentTarget.ts:133 (useDropIntentTarget)             |     – |     0 | medium   |
| D2  | A split preview hit-tests against pre-scroll screen coordinates                                                                        | src/react/dnd/useDropIntentTarget.ts:126 (useDropIntentTarget)             |     – |     0 | medium   |
| D3  | A stable drop-target ref stays registered to an old element                                                                            | src/react/dnd/useDropTarget.ts:51 (useDropTarget)                          |     – |     0 | medium   |
| D4  | Element-only split previews can also reflow a grid as an insertion                                                                     | src/react/dnd/useDropPreview.ts:75 (useDropPreview)                        |     – |     0 | medium   |
| D5  | Reorder setup blocks native drags even outside a marked grip                                                                           | src/react/dnd/useReorderSources.ts:110 (useReorderSources)                 |     – |     0 | medium   |
| D6  | Hidden stack children can remain selected in the tab model                                                                             | src/react/dnd/useStack.ts:59 (useStack)                                    |     – |     0 | medium   |
| D7  | Zoomed stacks report a different active child from the one they show                                                                   | src/react/dnd/useStack.ts:59 (useStack)                                    |     – |     0 | medium   |
| D8  | Reorder children still start touch drags when touchScroll is enabled                                                                   | src/react/dnd/useReorderSources.ts:93 (useReorderSources)                  |     – |     0 | medium   |
| D9  | useDropIntentTarget stays attached to the old element after its ref's current changes                                                  | src/react/dnd/useDropIntentTarget.ts:103 (useDropIntentTarget)             |     – |     0 | medium   |
| D10 | Stack previews move siblings as if the source were being inserted                                                                      | src/react/dnd/useDropPreview.ts:79 (useDropPreview)                        |     – |     0 | medium   |
| D11 | A hidden first tab makes useStack lose the visible tab band                                                                            | src/react/dnd/useStack.ts:55 (useStack)                                    |     – |     0 | medium   |
| D12 | Insertion geometry is read live during the drag, so the seam a drop resolves to depends on which direction the pointer approached from | src/react/dnd/useDropIntentTarget.ts:123 (useDropIntentTarget)             |     – |     0 | medium   |
| D13 | Rendering a container with reorder bindings on the server throws                                                                       | src/react/dnd/useReorderSources.ts:72 (useReorderSources)                  |     – |     0 | high     |
| D14 | Rerendering a target can reverse which registration supplies its policy                                                                | src/react/dnd/useDropTarget.ts:18 (useDropRegistration)                    |     – |     0 | medium   |
| D15 | Re-registering a live preview target makes release resolve against displaced panes                                                     | src/react/dnd/useDropIntentTarget.ts:126 (useDropIntentTarget)             |     – |     0 | medium   |
| D16 | A two-item horizontal flow list uses a vertical axis during same-parent reorder                                                        | src/react/dnd/useDropIntentTarget.ts:153 (useDropIntentTarget)             |     – |     0 | medium   |
| D17 | A configured split axis makes the layout preview disagree with the drop                                                                | src/react/dnd/useDropPreview.ts:70 (useDropPreview)                        |     – |     0 | medium   |
| D18 | During an insert preview the selected tab disagrees with the pane shown                                                                | src/react/dnd/useStack.ts:61 (useStack)                                    |     – |     0 | medium   |
| D19 | Scrolling during a preview shifts the cached hit box of a frozen pane                                                                  | src/react/dnd/useDropIntentTarget.ts:135 (useDropIntentTarget)             |     – |     0 | medium   |
| D20 | A replaced scroll wrapper leaves edge scrolling bound to the detached wrapper                                                          | src/react/dnd/useDropIntentTarget.ts:99 (useDropIntentTarget)              |     – |     0 | low      |
| D21 | The element split preview ignores the target pane's sticky position                                                                    | src/react/dnd/useDropPreview.ts:122 (splitPreviewStyle)                    |     – |     0 | medium   |
| D22 | A child can treat grip markup inside a nested pane as its own reorder grip                                                             | src/react/dnd/useReorderSources.ts:56 (isReorderGrip)                      |     – |     0 | low      |
| D23 | The public getInsertionIndex docs describe the wrong index for a paged target                                                          | src/react/dnd/useDropTarget.ts:43 (UseDropTargetOptions.getInsertionIndex) |     – |     0 | medium   |
| D24 | A pointer in the horizontal gap between wrapped flow rows resolves the drop into the first row                                         | src/react/dnd/useDropIntentTarget.ts:94 (flowDropIntent)                   |     – |     0 | medium   |
| D25 | A custom drop resolver receives zero depth for overlapping panes                                                                       | src/react/dnd/useDropIntentTarget.ts:172 (useDropIntentTarget)             |     – |     0 | medium   |
| D26 | Scrolling the same box offsets grid cell drops by the scroll distance                                                                  | src/react/dnd/useDropIntentTarget.ts:204 (useDropIntentTarget)             |     – |     0 | medium   |
| D27 | In layout mode the split shade can be drawn underneath a lower window                                                                  | src/react/dnd/useDropPreview.ts:126 (splitPreviewStyle)                    |     – |     0 | medium   |
| D28 | Changing a fitted container's scale during a preview leaves the cached hit bands at the old scale                                      | src/react/dnd/useDropIntentTarget.ts:176 (useDropIntentTarget)             |     – |     0 | medium   |
| D29 | The layout preview passes a scrolled box's viewport point as the layout cursor, so the preview is offset by the box's scroll           | src/react/dnd/useDropPreview.ts:99 (localCursor)                           |     – |     0 | low      |
| D30 | A nested grip with touch scrolling enabled inherits the outer pane's touch-action block, so touches on it cannot scroll                | src/react/dnd/useReorderSources.ts:171 (useReorderSources)                 |     – |     0 | medium   |
| D31 | A custom split intent cannot claim a drop while the pointer is over a nested stack                                                     | src/react/dnd/useDropIntentTarget.ts:136 (useDropIntentTarget)             |     – |     0 | medium   |
| D32 | In a wrapped flow row, a taller card next to the pointer hides the next insertion seam                                                 | src/react/dnd/useDropIntentTarget.ts:95 (flowDropIntent)                   |     – |     0 | medium   |
| D33 | Wrapped reverse flow picks the wrong seam between tracks                                                                               | src/react/dnd/useDropIntentTarget.ts:103 (flowDropIntent)                  |     – |     0 | low      |
| D34 | Custom split targets registered through useDropTarget cannot receive a stack's drop handoff                                            | src/react/dnd/useDropTarget.ts:104 (useDropTarget)                         |     – |     0 | medium   |
| D35 | A pending hold can still start a drag after its reorder grip has been removed                                                          | src/react/dnd/useReorderSources.ts:109 (useReorderSources)                 |     – |     0 | medium   |
| D36 | Resizing the viewport during an insertion preview leaves the cached drop midpoints out of date                                         | src/react/dnd/useDropIntentTarget.ts:203 (useDropIntentTarget)             |     – |     0 | medium   |
| D37 | Unplaced panes kept only for measurement end up in the drop resolver's child list                                                      | src/react/dnd/useDropIntentTarget.ts:207 (useDropIntentTarget)             |     – |     0 | medium   |
| D38 | A nested stack's insert-only custom resolver claims the drop and blocks the enclosing split                                            | src/react/dnd/useDropIntentTarget.ts:155 (useDropIntentTarget)             |     – |     0 | medium   |
| D39 | Live previews keep hit-testing children that were removed during the drag                                                              | src/react/dnd/useDropIntentTarget.ts:203 (useDropIntentTarget)             |     – |     0 | medium   |
| D40 | An outer explicit grip can claim a press that a nested reorder source exempts                                                          | src/react/dnd/useReorderSources.ts:78 (isNestedReorderGrip)                |     – |     0 | medium   |
| D41 | Preview hit-testing keeps stale cached child positions after a pane is resized                                                         | src/react/dnd/useDropIntentTarget.ts:290 (useDropIntentTarget)             |     – |     0 | medium   |
| D42 | A second touch cancels a pending hold on a reorder surface                                                                             | src/react/dnd/useReorderSources.ts:140 (useReorderSources)                 |     – |     0 | low      |
| D43 | A rotated (turned) container maps the pointer to the wrong grid cell and preview cursor                                                | src/react/dnd/useDropIntentTarget.ts:375 (useDropIntentTarget)             |     – |     0 | medium   |
| D44 | In a wrapped flex container, the flow drop can treat the cross axis as the insertion axis                                              | src/react/dnd/useDropIntentTarget.ts:125 (flowAxis)                        |     – |     0 | medium   |
| D45 | In a vertical RTL track holding a single card, the drop inserts on the wrong side of that card                                         | src/react/dnd/useDropIntentTarget.ts:199 (flowDropIntent)                  |     – |     0 | medium   |
| D46 | Hover geometry leaves out panes that the throttled React host is still displaying                                                      | src/react/dnd/useDropIntentTarget.ts:298 (useDropIntentTarget)             |     – |     0 | medium   |
| D47 | Move-locked hold-to-reorder panes still block the ordinary long-press behavior                                                         | src/react/dnd/useReorderSources.ts:168 (useReorderSources)                 |     – |     0 | low      |
| D48 | Preview resampling keeps the old child order after a live reorder during the drag                                                      | src/react/dnd/useDropIntentTarget.ts:316 (useDropIntentTarget)             |     – |     0 | medium   |
| D49 | A removed, replaced, or disabled drop target stays registered and active until passive effects run                                     | src/react/dnd/useDropTarget.ts:32 (useDropRegistration)                    |     – |     0 | medium   |
| D50 | A custom strip drop resolver scans panes in the wrong order after a raise                                                              | src/react/dnd/useDropIntentTarget.ts:391 (useDropIntentTarget)             |     – |     0 | medium   |
| D51 | Presses inside an inherited contenteditable region can start a pane reorder                                                            | src/react/dnd/useReorderSources.ts:118 (isReorderGrip)                     |     – |     0 | medium   |
| D52 | useDropTarget ignores the positional drop-acceptance argument that the concepts guide documents                                        | src/react/dnd/useDropTarget.ts:76 (useDropTarget)                          |     – |     0 | low      |
| D53 | In a non-wrapping flex drop target, padding turns a drop inside the row into a prepend or append                                       | src/react/dnd/useDropIntentTarget.ts:191 (flowDropIntent)                  |     – |     0 | medium   |
| D54 | Reorder sources that are locked still suppress native drags                                                                            | src/react/dnd/useReorderSources.ts:234 (useReorderSources)                 |     – |     0 | low      |
| D55 | After a view change, the preview cursor can stay in the previous layout's coordinate space                                             | src/react/dnd/useDropPreview.ts:84 (useDropPreview)                        |     – |     0 | medium   |
| D56 | A reflected (mirrored) strip inserts on the wrong side of its children                                                                 | src/react/dnd/useDropIntentTarget.ts:400 (useDropIntentTarget)             |     – |     0 | low      |
| D57 | A split on a reflected axis opens on the opposite side from the pointer                                                                | src/react/dnd/useDropIntentTarget.ts:418 (useDropIntentTarget)             |     – |     0 | low      |
| D58 | A drop index still takes effect when a registered intent resolver declines to answer                                                   | src/react/dnd/useDropTarget.ts:101 (useDropTarget)                         |     – |     0 | low      |
| D59 | Wrapped flex items on the same line can be treated as separate drop rows                                                               | src/react/dnd/useDropIntentTarget.ts:192 (flowDropIntent)                  |     – |     0 | medium   |
| D60 | A nested stack can lose its selected-tab indicator during an outer drop preview                                                        | src/react/dnd/useStack.ts:64 (useStack)                                    |     – |     0 | medium   |
| D61 | A stack can hand a drop meant for a custom inner split to an enclosing target                                                          | src/react/dnd/useDropIntentTarget.ts:290 (useDropIntentTarget)             |     – |     0 | medium   |
| D62 | A drop target stays attached to the old element when a child replaces the ref                                                          | src/react/dnd/useDropTarget.ts:32 (useDropRegistration)                    |     – |     0 | medium   |
| D63 | The README custom resolver uses the wrong insertion index on a paged container                                                         | src/react/dnd/useDropIntentTarget.ts:430 (useDropIntentTarget)             |     – |     0 | low      |
| D64 | Insertion beside a single CSS grid child uses the vertical midpoint                                                                    | src/react/dnd/useDropIntentTarget.ts:126 (flowAxis)                        |     – |     0 | medium   |
| D65 | Marking the reorder wrapper itself as its grip does not start a touch drag                                                             | src/react/dnd/useReorderSources.ts:75 (bindHandlePolicy)                   |     – |     0 | medium   |
| D66 | A custom resolver sees the child order change when its own preview appears                                                             | src/react/dnd/useDropIntentTarget.ts:351 (useDropIntentTarget)             |     – |     0 | medium   |
| D67 | A move-locked reorder pane still consumes touch scrolling                                                                              | src/react/dnd/useReorderSources.ts:246 (useReorderSources)                 |     – |     0 | medium   |
| D68 | Custom split intents open on the opposite side from the pointer when the axis is reflected                                             | src/react/dnd/useDropIntentTarget.ts:431 (useDropIntentTarget)             |     – |     0 | medium   |
| D69 | A pending reorder press can still start a drag after its grip changes                                                                  | src/react/dnd/useReorderSources.ts:209 (useReorderSources)                 |     – |     0 | low      |
| D70 | An empty stack showing an incoming preview loses its tab band                                                                          | src/react/dnd/useStack.ts:59 (useStack)                                    |     – |     0 | low      |
| D71 | After scrolling, a sticky strip pane offers the wrong trailing insertion seam                                                          | src/react/dnd/useDropIntentTarget.ts:421 (getDropIntent)                   |     – |     0 | medium   |
| D72 | After a pane is raised, a custom grid hit-test receives stale DOM order                                                                | src/react/dnd/useDropIntentTarget.ts:401 (getDropIntent)                   |     – |     0 | medium   |
| D73 | Removing a target's insertion callback can silently promote an unrelated drop policy in its place                                      | src/react/dnd/useDropTarget.ts:106 (useDropTarget)                         |     – |     0 | medium   |
| D74 | A single child in vertical CSS flow is given the wrong insertion axis                                                                  | src/react/dnd/useDropIntentTarget.ts:125 (flowAxis)                        |     – |     0 | medium   |
| D75 | A full-width grid heading makes subsequent horizontal drop seams unreachable                                                           | src/react/dnd/useDropIntentTarget.ts:134 (flowAxis)                        |     1 |     5 | medium   |
| D76 | A split preview can switch its target to a pane painted underneath the original target                                                 | src/react/dnd/useDropIntentTarget.ts:102 (unshiftedChildren)               |     1 |     1 | medium   |
| D77 | A split shade can paint over a sibling that covers the target pane                                                                     | src/react/dnd/useDropPreview.ts:141 (splitPreviewStyle)                    |     1 |     3 | low      |
| D78 | An out-of-scope stack model reports a collapsed zoom target as the active child                                                        | src/react/dnd/useStack.ts:75 (useStack)                                    |     1 |     4 | medium   |
| D79 | A responsive reorder grip keeps stale display and touch behavior after a resize                                                        | src/react/dnd/useReorderSources.ts:102 (bindHandlePolicy)                  |     1 |     5 | medium   |
| D80 | Replacing a drop policy leaves a stationary hover showing the old policy's decision                                                    | src/react/dnd/useDropTarget.ts:53 (useDropRegistration)                    |     1 |     3 | medium   |
| D81 | A grid item spanning several rows merges those rows into one drop track                                                                | src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)                  |     2 |     3 | medium   |
| D82 | The displaced hit test rounds fractional container borders, so its geometry is off                                                     | src/react/dnd/useDropIntentTarget.ts:96 (unshiftedChildren)                |     2 |     1 | low      |
| D83 | A right-aligned item that starts a new flex line is grouped into the previous line's drop track                                        | src/react/dnd/useDropIntentTarget.ts:214 (flowDropIntent)                  |     2 |     4 | medium   |
| D84 | Edge scrolling moves frozen drop targets in the hit test before the scroll event fires                                                 | src/react/dnd/useDropIntentTarget.ts:95 (unshiftedChildren)                |     2 |     1 | medium   |
| D85 | A failed same-parent split preview shades the dragged pane's original slot                                                             | src/react/dnd/useDropPreview.ts:119 (splitPreviewStyle)                    |     2 |     5 | medium   |
| D86 | A frozen grid header can accept a cell drop into a grid row that is hidden beneath it                                                  | src/react/dnd/useDropIntentTarget.ts:352 (useDropIntentTarget)             |     3 |     1 | medium   |
| D87 | Overlapping sticky headings can target a pane painted behind the frozen corner                                                         | src/react/dnd/useDropIntentTarget.ts:485 (useDropIntentTarget)             |     3 |     2 | medium   |
| D88 | Whole-pane reorder stops an inner source from yielding touches to the page, so touch scrolling on it is blocked                        | src/react/dnd/useReorderSources.ts:268 (useReorderSources)                 |     3 |     1 | medium   |
| D89 | A detached drop target keeps overriding the live target's policy and resolver                                                          | src/react/dnd/useDropTarget.ts:39 (useDropRegistration)                    |     4 |     1 | medium   |
| D90 | Item alignment can split a single CSS grid row into two drop tracks                                                                    | src/react/dnd/useDropIntentTarget.ts:220 (flowDropIntent)                  |     4 |     1 | low      |
| D91 | A custom split intent's logical edge is reversed in a mirrored container, so the split opens on the side opposite the pointer          | src/react/dnd/useDropIntentTarget.ts:494 (useDropIntentTarget)             |     5 |     1 | low      |
| D92 | A nested stack's incoming tab preview claims the drop and blocks the enclosing split                                                   | src/react/dnd/useDropIntentTarget.ts:319 (useDropIntentTarget)             |     5 |     2 | medium   |
| D93 | The documented custom drop resolver inserts on the wrong side of the pointer in a mirrored strip                                       | src/react/dnd/useDropIntentTarget.ts:490 (useDropIntentTarget)             |     6 |     1 | medium   |
| D94 | Changing the drop resolver leaves the old offer showing under a stationary pointer                                                     | src/react/dnd/useDropTarget.ts:58 (useDropRegistration)                    |     7 |     1 | medium   |
| D95 | The documented custom split resolver puts panes on the opposite side in a mirrored layout                                              | src/react/dnd/useDropIntentTarget.ts:675 (useDropIntentTarget)             |     7 |     1 | medium   |
| D96 | Wrapped flex children with margins can be merged into a single drop row                                                                | src/react/dnd/useDropIntentTarget.ts:366 (flowDropIntent)                  |     7 |     1 | medium   |
| D97 | A CSS grid percentage gap moves drop seams into the wrong row                                                                          | src/react/dnd/useDropIntentTarget.ts:279 (cssGridTracks)                   |     7 |     1 | medium   |
| D98 | Ancestor class changes leave reorder grips with stale display overrides                                                                | src/react/dnd/useReorderSources.ts:111 (bindHandlePolicy)                  |     7 |     1 | medium   |
| D99 | A same-stack split preview marks the dragged tab active                                                                                | src/react/dnd/useStack.ts:70 (useStack)                                    |     7 |     1 | low      |
