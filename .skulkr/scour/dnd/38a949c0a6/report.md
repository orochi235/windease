# dnd: saturation

Repeated blind reviews of the area `dnd` (11 files, 1914 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $1.24, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (10.6%). The next defect should cost about $0.19. `skulkr scour report dnd` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       25 |  25 |       25 |  25 |   0 |          – |      – |        – | $0.32 |    $0.01 |     2.3 |
|   2 | codex  |       21 |   6 |       31 |  16 |  15 |       35.3 |    4.3 |    12.1% | $0.56 |    $0.03 |     2.7 |
|   3 | codex  |       24 |   4 |       35 |  13 |  10 |       40.6 |    5.6 |    10.6% | $0.52 |    $0.04 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       35 |       40.6 |    5.6 |    10.6% |       – |
| all sources | Chao2     |         3 |       35 |        3.0 |    5.6 |    10.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | Child rectangle measurement runs from a core module                                                                   | src/dnd/insertionIndex.ts:38 (childRectsForContainer)      |     1 |     3 | low      |
| D2  | Removing layered drop targets out of order restores an unregistered element                                           | src/dnd/DragController.ts:158 (registerDropTarget)         |     1 |     3 | medium   |
| D3  | Replacing a hovered registration leaves the old element painted                                                       | src/dnd/DragController.ts:235 (reflectHover)               |     1 |     2 | low      |
| D4  | A missing or cyclic destination can be reported as accepted                                                           | src/dnd/DragEngine.ts:515 (checkAccept)                    |     1 |     3 | medium   |
| D5  | Drop revalidation omits locks acquired by the source during a drag                                                    | src/dnd/DragEngine.ts:515 (checkAccept)                    |     1 |     3 | medium   |
| D6  | Structural hover accepts drops that require moving a pane out of a protected parent                                   | src/dnd/DragEngine.ts:708 (checkIntent)                    |     1 |     3 | medium   |
| D7  | An existing stack refuses drops onto a move-locked tab even though the tab stays put                                  | src/dnd/DragEngine.ts:721 (checkIntent)                    |     1 |     2 | low      |
| D8  | Specialized drops bypass the source parent's order control                                                            | src/dnd/DragEngine.ts:840 (commitDrop)                     |     1 |     3 | medium   |
| D9  | Release can commit a stale intent after the target changes                                                            | src/dnd/DragEngine.ts:812 (drop)                           |     1 |     3 | medium   |
| D10 | Canceling from the final hover notification makes drop throw                                                          | src/dnd/DragEngine.ts:819 (drop)                           |     1 |     3 | medium   |
| D11 | Mounted children consume visible drop capacity                                                                        | src/dnd/DragEngine.ts:627 (prospectiveItems)               |     1 |     3 | medium   |
| D12 | Collapse policies and hover disagree on tear-only acceptance                                                          | src/dnd/DragEngine.ts:373 (tryBegin)                       |     1 |     2 | medium   |
| D13 | Tearing a tab into a scaled view uses screen pixels as layout pixels                                                  | src/dnd/DragEngine.ts:914 (dropTear)                       |     1 |     3 | medium   |
| D14 | Edge scrolling keeps scheduling frames after a scroller stops moving                                                  | src/dnd/DragEngine.ts:482 (autoScroll)                     |     1 |     1 | low      |
| D15 | Inline scheduling scrolls twice per pointer sample                                                                    | src/dnd/DragEngine.ts:489 (autoScroll)                     |     1 |     2 | low      |
| D16 | A wrapping split can fail after the split has already committed                                                       | src/dnd/structuralDrop.ts:65 (dropSplit)                   |     1 |     3 | medium   |
| D17 | An armed touch hold blocks independent touches from scrolling                                                         | src/dnd/touchHold-dom.ts:4 (onTouchMove)                   |     1 |     1 | low      |
| D18 | Mutating a zero edge-scroll result changes future calls                                                               | src/dnd/edgeScroll.ts:20 (ZERO)                            |     1 |     1 | low      |
| D19 | Pin-adjusted hover seams lose the requested slot around hidden siblings                                               | src/dnd/DragEngine.ts:662 (landingIndex)                   |     1 |     2 | low      |
| D20 | Structural drops can bypass the actual destination's acceptance rules                                                 | src/dnd/DragEngine.ts:729 (checkIntent)                    |     1 |     2 | medium   |
| D21 | Stacking a floating pane into an existing tear-enabled stack skips docking                                            | src/dnd/DragEngine.ts:846 (commitDrop)                     |     1 |     2 | medium   |
| D22 | Fresh cell intents keep notifying subscribers at the same point                                                       | src/dnd/DragEngine.ts:170 (sameIntent)                     |     1 |     2 | low      |
| D23 | A public child rectangle helper returns grandchildren for ordinary markup                                             | src/dnd/insertionIndex.ts:42 (childRectsForContainer)      |     1 |     3 | low      |
| D24 | Controlled cross-parent proposals depend on the first host callback's mutations                                       | src/dnd/controlledOrder.ts:58 (commitControlled)           |     1 |     1 | low      |
| D25 | A stack can cede a split drop to an unrelated overlapping container                                                   | src/dnd/DragEngine.ts:431 (sample)                         |     1 |     1 | medium   |
| D26 | Removing one of several registrations on the same element clears hover styling the surviving registration still needs | src/dnd/DragController.ts:185 (registerDropTarget cleanup) |     2 |     1 | low      |
| D27 | The DOM drag controller sits outside the designated DOM adapter paths                                                 | src/dnd/DragController.ts:157 (registerDropTarget)         |     2 |     1 | low      |
| D28 | An edge-scroll animation frame queued during a drag still runs after the drop completes                               | src/dnd/DragEngine.ts:996 (clear)                          |     2 |     2 | medium   |
| D29 | Merging a class-instance drop target drops its prototype geometry methods                                             | src/dnd/DragEngine.ts:281 (mergeTarget)                    |     2 |     2 | medium   |
| D30 | The midpoint API's types accept bounds missing the fields the selected axis reads                                     | src/dnd/insertionIndex.ts:16 (insertionIndexByMidpoint)    |     2 |     1 | low      |
| D31 | The window pointerup fallback ignores the release coordinates                                                         | src/dnd/DragController.ts:257 (bindWindowUp)               |     2 |     1 | medium   |
| D32 | A split drop shows acceptance even when it would resize a resize-locked fixed-size pane                               | src/dnd/DragEngine.ts:707 (checkIntent)                    |     3 |     1 | medium   |
| D33 | Acceptance policies are given the item's old explicit cell, not the target cell of a cell drop                        | src/dnd/DragEngine.ts:634 (prospectiveItems)               |     3 |     1 | medium   |
| D34 | A target that was closed during the drag can still receive the drop through its cached hover                          | src/dnd/DragEngine.ts:828 (drop)                           |     3 |     1 | medium   |
| D35 | After a raise reorders a strip, midpoint insertion can skip the first visible slot                                    | src/dnd/insertionIndex.ts:22 (insertionIndexByMidpoint)    |     3 |     1 | medium   |
