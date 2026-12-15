# dnd_1: saturation

Repeated blind reviews of the area `dnd_1` (8 files, 1171 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report dnd_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       15 |  14 |       15 |  15 |   0 |          – |      – |        – | $0.54 |    $0.04 |     2.6 |
|   2 | codex  |       17 |   7 |       24 |  16 |   8 |       32.0 |    8.0 |    25.0% | $0.56 |    $0.05 |     2.8 |
|   3 | codex  |       16 |   4 |       30 |  16 |  10 |       38.5 |    8.5 |    20.5% | $0.61 |    $0.06 |     2.8 |
|   4 | codex  |        8 |   7 |       37 |  22 |  11 |       53.5 |   16.5 |    29.5% | $0.45 |    $0.06 |     2.3 |
|   5 | codex  |       11 |   6 |       43 |  23 |  16 |       56.2 |   13.2 |    25.5% | $0.55 |    $0.06 |     2.8 |
|   6 | codex  |       10 |   2 |       45 |  22 |  14 |       59.4 |   14.4 |    22.8% | $0.46 |    $0.07 |     2.3 |
|   7 | codex  |        7 |   4 |       49 |  26 |  11 |       75.3 |   26.3 |    27.1% | $0.46 |    $0.07 |     2.1 |
|   8 | codex  |        9 |   4 |       53 |  28 |  12 |       81.6 |   28.6 |    26.8% | $0.57 |    $0.08 |     3.1 |
|   9 | codex  |       10 |   3 |       56 |  28 |  12 |       85.0 |   29.0 |    24.6% | $0.52 |    $0.08 |     2.9 |
|  10 | codex  |        9 |   6 |       62 |  34 |  11 |      109.3 |   47.3 |    28.3% | $0.57 |    $0.09 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        13 |       84 |       10.0 |   35.1 |    21.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                          | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Removing layered drop targets out of order restores an unregistered element                                                                             | src/dnd/DragController.ts:158 (registerDropTarget)             |     – |     0 | medium   |
| D2  | Replacing a hovered registration leaves the old element painted                                                                                         | src/dnd/DragController.ts:235 (reflectHover)                   |     3 |     1 | medium   |
| D3  | A missing or cyclic destination can be reported as accepted                                                                                             | src/dnd/DragEngine.ts:515 (checkAccept)                        |     – |     0 | medium   |
| D4  | Drop revalidation omits locks acquired by the source during a drag                                                                                      | src/dnd/DragEngine.ts:515 (checkAccept)                        |     – |     0 | medium   |
| D5  | Structural hover accepts drops that require moving a pane out of a protected parent                                                                     | src/dnd/DragEngine.ts:708 (checkIntent)                        |     – |     0 | medium   |
| D6  | An existing stack refuses drops onto a move-locked tab even though the tab stays put                                                                    | src/dnd/DragEngine.ts:721 (checkIntent)                        |     – |     0 | low      |
| D7  | Specialized drops bypass the source parent's order control                                                                                              | src/dnd/DragEngine.ts:840 (commitDrop)                         |     3 |     1 | medium   |
| D8  | Release can commit a stale intent after the target changes                                                                                              | src/dnd/DragEngine.ts:812 (drop)                               |     2 |     3 | medium   |
| D9  | Canceling from the final hover notification makes drop throw                                                                                            | src/dnd/DragEngine.ts:819 (drop)                               |     – |     0 | medium   |
| D10 | Mounted children consume visible drop capacity                                                                                                          | src/dnd/DragEngine.ts:627 (prospectiveItems)                   |     – |     0 | medium   |
| D11 | Collapse policies and hover disagree on tear-only acceptance                                                                                            | src/dnd/DragEngine.ts:373 (tryBegin)                           |     – |     0 | medium   |
| D12 | Tearing a tab into a scaled view uses screen pixels as layout pixels                                                                                    | src/dnd/DragEngine.ts:914 (dropTear)                           |     – |     0 | medium   |
| D13 | Edge scrolling keeps scheduling frames after a scroller stops moving                                                                                    | src/dnd/DragEngine.ts:482 (autoScroll)                         |     – |     0 | low      |
| D14 | Inline scheduling scrolls twice per pointer sample                                                                                                      | src/dnd/DragEngine.ts:489 (autoScroll)                         |     – |     0 | low      |
| D15 | Pin-adjusted hover seams lose the requested slot around hidden siblings                                                                                 | src/dnd/DragEngine.ts:662 (landingIndex)                       |     – |     0 | low      |
| D16 | Structural drops can bypass the actual destination's acceptance rules                                                                                   | src/dnd/DragEngine.ts:729 (checkIntent)                        |     – |     0 | medium   |
| D17 | Stacking a floating pane into an existing tear-enabled stack skips docking                                                                              | src/dnd/DragEngine.ts:846 (commitDrop)                         |     – |     0 | medium   |
| D18 | Fresh cell intents keep notifying subscribers at the same point                                                                                         | src/dnd/DragEngine.ts:170 (sameIntent)                         |     – |     0 | low      |
| D19 | A stack can cede a split drop to an unrelated overlapping container                                                                                     | src/dnd/DragEngine.ts:431 (sample)                             |     – |     0 | medium   |
| D20 | Removing one of several registrations on the same element clears hover styling the surviving registration still needs                                   | src/dnd/DragController.ts:185 (registerDropTarget cleanup)     |     – |     0 | low      |
| D21 | The DOM drag controller sits outside the designated DOM adapter paths                                                                                   | src/dnd/DragController.ts:157 (registerDropTarget)             |     2 |     3 | medium   |
| D22 | An edge-scroll animation frame queued during a drag still runs after the drop completes                                                                 | src/dnd/DragEngine.ts:996 (clear)                              |     – |     0 | medium   |
| D23 | Merging a class-instance drop target drops its prototype geometry methods                                                                               | src/dnd/DragEngine.ts:281 (mergeTarget)                        |     – |     0 | medium   |
| D24 | The window pointerup fallback ignores the release coordinates                                                                                           | src/dnd/DragController.ts:257 (bindWindowUp)                   |     – |     0 | medium   |
| D25 | A split drop shows acceptance even when it would resize a resize-locked fixed-size pane                                                                 | src/dnd/DragEngine.ts:707 (checkIntent)                        |     – |     0 | medium   |
| D26 | Acceptance policies are given the item's old explicit cell, not the target cell of a cell drop                                                          | src/dnd/DragEngine.ts:634 (prospectiveItems)                   |     1 |     2 | medium   |
| D27 | A target that was closed during the drag can still receive the drop through its cached hover                                                            | src/dnd/DragEngine.ts:828 (drop)                               |     – |     0 | medium   |
| D28 | Hover accepts a wrap that the store then rejects because the wrap would dissolve the source parent                                                      | src/dnd/DragEngine/accept/intent.ts:56 (checkIntent)           |     1 |     3 | medium   |
| D29 | Cell drops within the same parent skip the strategy's acceptance check                                                                                  | src/dnd/DragEngine/accept/check.ts:137 (checkTargetPolicy)     |     1 |     1 | medium   |
| D30 | Scroll clipping shifts the origin of a torn-out tab                                                                                                     | src/dnd/DragEngine/commit/tear.ts:25 (dropTear)                |     1 |     3 | medium   |
| D31 | Tear preview can reject a drop that the float hook would accept at the cursor position                                                                  | src/dnd/DragEngine/accept/prospective.ts:51 (prospectiveItems) |     1 |     3 | medium   |
| D32 | A rejected float placement still changes the torn tab's size                                                                                            | src/dnd/DragEngine/commit/tear.ts:31 (dropTear)                |     1 |     2 | medium   |
| D33 | Drag target options cannot turn off splitting on an older registration of the same element                                                              | src/dnd/DragController.ts:185 (registerDropTarget)             |     1 |     1 | low      |
| D34 | Removing the top registration leaves stale hover on the surviving layer                                                                                 | src/dnd/DragEngine/engine.ts:103 (addDropTarget)               |     1 |     3 | medium   |
| D35 | Calling an old cleanup a second time removes a different live registration                                                                              | src/dnd/DragEngine/engine.ts:99 (addDropTarget)                |     1 |     2 | low      |
| D36 | A reused intent object changes the public hover without notifying subscribers                                                                           | src/dnd/DragEngine/hover.ts:48 (withHover)                     |     1 |     3 | low      |
| D37 | A retained collapse drag answers for the next drag's source                                                                                             | src/dnd/DragEngine/engine.ts:192 (tryBegin)                    |     1 |     1 | low      |
| D38 | A synchronous auto-scroll sample can publish the pre-scroll target last, overwriting the post-scroll one                                                | src/dnd/DragEngine/engine.ts:227 (sample)                      |     1 |     1 | low      |
| D39 | A strategy exception during release sampling leaves the drag active                                                                                     | src/dnd/DragEngine/engine.ts:286 (drop)                        |     1 |     2 | medium   |
| D40 | A hidden drag source counts against the destination's visible-child limit                                                                               | src/dnd/DragEngine/accept/prospective.ts:40 (prospectiveItems) |     1 |     3 | low      |
| D41 | Docking can move a resize-locked child and then fail to clear its floating placement                                                                    | src/dnd/DragEngine/commit/drop.ts:51 (commitDrop)              |     1 |     3 | medium   |
| D42 | Insert acceptance policy is shown the source at the wrong position in the prospective items                                                             | src/dnd/DragEngine/accept/prospective.ts:25 (prospectiveItems) |     2 |     2 | medium   |
| D43 | Drop with no explicit point skips hit-testing after the last sample fell outside every target                                                           | src/dnd/DragEngine/engine.ts:283 (drop)                        |     2 |     2 | medium   |
| D44 | Hover accepts wrapping an ancestor of the source although the store refuses the drop                                                                    | src/dnd/DragEngine/accept/intent.ts:34 (checkIntent)           |     2 |     1 | medium   |
| D45 | An enclosing target rejects a drop that only adds a child to a nested stack                                                                             | src/dnd/DragEngine/accept/check.ts:34 (checkAccept)            |     2 |     1 | medium   |
| D46 | Dock acceptance is evaluated with the floating placement the dock will clear                                                                            | src/dnd/DragEngine/accept/prospective.ts:40 (prospectiveItems) |     2 |     2 | medium   |
| D47 | An older cleanup deletes a replacement order control registered with the same callback                                                                  | src/dnd/DragEngine/engine.ts:132 (registerOrderControl)        |     2 |     1 | medium   |
| D48 | A lifecycle dwell leaves capacity validation using stale incoming placement                                                                             | src/dnd/DragEngine/accept/prospective.ts:40 (prospectiveItems) |     2 |     1 | medium   |
| D49 | Under pointer throttling, a cell drop can write the new cell into the wrong parent                                                                      | src/dnd/DragEngine/commit/drop.ts:89 (commitDrop)              |     3 |     1 | medium   |
| D50 | A registration that has not been published yet can collide with a generated group ID                                                                    | src/dnd/DragEngine/commit/drop.ts:27 (createIdMaker)           |     3 |     1 | medium   |
| D51 | A cell arrival runs the destination's land hook before its cell is written                                                                              | src/dnd/DragEngine/commit/drop.ts:89 (commitDrop)              |     3 |     1 | medium   |
| D52 | Tearing into a desktop can ignore the stack's configured tear size                                                                                      | src/dnd/DragEngine/commit/tear.ts:31 (dropTear)                |     3 |     2 | medium   |
| D53 | Registering an additional policy layer on a drop target element removes that target's scroll clipping                                                   | src/dnd/DragController.ts:179 (registerDropTarget)             |     4 |     5 | medium   |
| D54 | Window pointerup safety listeners do not catch gestures that end inside a same-origin iframe                                                            | src/dnd/DragController.ts:276 (bindWindowUp)                   |     4 |     1 | medium   |
| D55 | Acceptance policies are shown the moved node with its old pin index                                                                                     | src/dnd/DragEngine/accept/prospective.ts:48 (prospectiveItems) |     4 |     3 | low      |
| D56 | Docking onto an existing tab can dissolve the destination before the docked tab is activated                                                            | src/dnd/DragEngine/commit/drop.ts:55 (commitDrop)              |     4 |     3 | medium   |
| D57 | Tear acceptance lays out the source stack again on every pointer sample                                                                                 | src/dnd/DragEngine/accept/check.ts:63 (checkAccept)            |     4 |     3 | medium   |
| D58 | Controlled insertions show docking on hover but the drop only makes an order change                                                                     | src/dnd/DragEngine/commit/drop.ts:99 (commitDrop)              |     4 |     6 | medium   |
| D59 | Scroll clipping counts the scrollbar and border as visible target area                                                                                  | src/dnd/DragController.ts:68 (targetBounds)                    |     4 |     3 | medium   |
| D60 | A controlled grid reorder is accepted on a cell change that the drop never makes                                                                        | src/dnd/DragEngine/accept/prospective.ts:49 (prospectiveItems) |     5 |     1 | medium   |
| D61 | Mounting a deeper drop target under a stationary cursor leaves hover on the old target                                                                  | src/dnd/DragEngine/engine.ts:99 (addDropTarget)                |     5 |     2 | medium   |
| D62 | A headless drag released without samples ignores the explicit initial cursor it began with                                                              | src/dnd/DragEngine/engine.ts:303 (drop)                        |     5 |     1 | low      |
| D63 | A throttled pending move from a prior drag triggers the old parent's drag-out lock when a new drag starts                                               | src/dnd/DragEngine/engine.ts:164 (tryBegin)                    |     5 |     1 | medium   |
| D64 | Keyboard transfer checks the destination policy in append order instead of at the planned slot                                                          | src/dnd/DragEngine/accept/check.ts:107 (checkReparentPolicy)   |     5 |     1 | medium   |
| D65 | A throwing state subscriber stops other subscribers from seeing the drag teardown                                                                       | src/dnd/DragEngine/engine.ts:349 (emit)                        |     5 |     1 | medium   |
| D66 | Tearing a tab into a target that scrolls its own content places the tab at the wrong content coordinates because the scroll offset is not accounted for | src/dnd/DragEngine/commit/tear.ts:43 (tearInputAt)             |     6 |     1 | medium   |
| D67 | Creating a new tear-enabled stack leaves the dragged tab's floating placement and size in place instead of docking it                                   | src/dnd/DragEngine/commit/drop.ts:63 (commitDrop)              |     6 |     1 | medium   |
| D68 | Capacity checks count a source group that will be auto-pruned as a surviving child of the destination                                                   | src/dnd/DragEngine/accept/prospective.ts:24 (prospectiveItems) |     7 |     3 | medium   |
| D69 | A tear uses the stack size cached at the first hover, so a resize after that gives the wrong size                                                       | src/dnd/DragEngine/engine.ts:195 (tryBegin)                    |     7 |     3 | medium   |
| D70 | A structural intent can drop even when the hovered target explicitly refuses it                                                                         | src/dnd/DragEngine/accept/check.ts:38 (checkAccept)            |     7 |     1 | medium   |
| D71 | Acceptance checks leave out the measured sizes of the destination's existing children                                                                   | src/dnd/DragEngine/accept/prospective.ts:47 (prospectiveItems) |     7 |     2 | medium   |
| D72 | Calling a natural-size reader's teardown can remove a different live registration                                                                       | src/dnd/DragController.ts:195 (registerNaturalSizeReader)      |     8 |     2 | low      |
| D73 | The acceptance query run without a cursor ignores the stack's configured tear size                                                                      | src/dnd/DragEngine/commit/tear.ts:39 (tearInputAt)             |     8 |     1 | medium   |
| D74 | A measured tab cannot be torn out when its source stack has no registered bounds                                                                        | src/dnd/DragEngine/accept/prospective.ts:49 (prospectiveItems) |     8 |     1 | medium   |
| D75 | Filtering by drag kind can use an out-of-date kind when the drag is released                                                                            | src/dnd/DragEngine/accept/check.ts:139 (checkTargetPolicy)     |     8 |     1 | medium   |
| D76 | Cancelling a drag from inside a state notification and starting a new one can publish the replacement drag's state to subscribers twice                 | src/dnd/DragEngine/engine.ts:359 (emit)                        |     9 |     1 | low      |
| D77 | Tear acceptance gives the destination strategy the old state instead of the state after the tear                                                        | src/dnd/DragEngine/accept/check.ts:69 (checkAccept)            |     9 |     1 | medium   |
| D78 | A subscriber that mutates the published cell hover object also changes the intent the drop will commit                                                  | src/dnd/DragEngine/hover.ts:48 (withHover)                     |     9 |     1 | low      |
| D79 | A controlled hover surface blocks drops that change only a nested stack                                                                                 | src/dnd/DragEngine/accept/intent.ts:64 (checkIntent)           |    10 |     1 | medium   |
| D80 | Acceptance sees a group that will dissolve instead of the child that replaces it                                                                        | src/dnd/DragEngine/accept/prospective.ts:45 (prospectiveItems) |    10 |     1 | medium   |
| D81 | A lock set when the tear transaction begins leaves the tab partially floated                                                                            | src/dnd/DragEngine/commit/tear.ts:24 (dropTear)                |    10 |     1 | medium   |
| D82 | Acceptance is shown the wrong order after pruning shifts a pinned sibling                                                                               | src/dnd/DragEngine/accept/prospective.ts:41 (prospectiveItems) |    10 |     1 | medium   |
| D83 | A drop target inside a shadow root can lose to an enclosing target because depth is miscounted                                                          | src/dnd/DragController.ts:106 (ancestorDepth)                  |    10 |     1 | low      |
| D84 | Cached tear sizing still scans the source tab list on every pointer sample                                                                              | src/dnd/DragEngine/commit/tear.ts:104 (tearSizeReader)         |    10 |     1 | low      |
