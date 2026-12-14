# store_2: saturation

Repeated blind reviews of the area `store_2` (8 files, 1509 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report store_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.47 |    $0.07 |     2.7 |
|   2 | codex  |        9 |   6 |       13 |   8 |   5 |       16.2 |    3.2 |    19.8% | $0.51 |    $0.08 |     2.9 |
|   3 | codex  |        7 |   4 |       17 |  11 |   4 |       27.1 |   10.1 |    32.3% | $0.54 |    $0.09 |     2.9 |
|   4 | codex  |        9 |   1 |       18 |   8 |   6 |       22.0 |    4.0 |    15.7% | $0.52 |    $0.11 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         7 |       38 |        4.0 |    7.8 |    17.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Splitting onto a sibling pinned in the final slot throws after moving both panes                                                            | src/store.ts:2124 (splitInto)                                                                 |     – |     0 | high     |
| D2  | Splitting a pane onto its auto-pruning parent can leave a partial split                                                                     | src/store.ts:2070 (splitInto)                                                                 |     – |     0 | high     |
| D3  | Stacking a pane onto its auto-pruning parent deletes the onto pane                                                                          | src/store.ts:2018 (stackNodes)                                                                |     – |     0 | medium   |
| D4  | Stacking onto a pinned pane displaces a neighboring pinned pane                                                                             | src/store.ts:1996 (stackNodes)                                                                |     – |     0 | medium   |
| D5  | Splitting or stacking a celled pane can drop the wrapper's grid cell                                                                        | src/store.ts:2017 (stackNodes), src/store.ts:2107 (splitInto)                                 |     – |     0 | medium   |
| D6  | Split validation and layout can use different axes                                                                                          | src/store.ts:2099 (splitInto)                                                                 |     – |     0 | medium   |
| D7  | Moving a pane can leave stale focus memory or erase another pane's memory                                                                   | src/store.ts:863 (settle)                                                                     |     – |     0 | medium   |
| D8  | A turn chained from its final angle update is canceled                                                                                      | src/store.ts:1210 (tick)                                                                      |     – |     0 | medium   |
| D9  | The unsplit API comment denies the automatic collapse the store performs                                                                    | src/store.ts:1923 (unsplit)                                                                   |     – |     0 | low      |
| D10 | Layout sees live child visibility while the child's publication is held                                                                     | src/store.ts:270 (getChildren)                                                                |     – |     0 | medium   |
| D11 | Splitting onto a pinned target can move a different pinned sibling out of its slot                                                          | src/store.ts:2124 (splitInto)                                                                 |     – |     0 | medium   |
| D12 | One subscriber that throws can leave throttled changes unpublished                                                                          | src/store.ts:204 (Store constructor)                                                          |     – |     0 | medium   |
| D13 | Overlapping turns are recorded as a single undo step                                                                                        | src/store.ts:1178 (turnTo)                                                                    |     – |     0 | medium   |
| D14 | Removing a sibling shifts a pin even when its held slot still exists                                                                        | src/store.ts:1042 (clampPins)                                                                 |     – |     0 | medium   |
| D15 | Dropping onto an existing stack silently discards the supplied stack configuration                                                          | src/store.ts:1966 (stackNodes)                                                                |     – |     0 | low      |
| D16 | Free-form patches silently drop an own __proto__ key                                                                                        | src/store/patches.ts:83 (setMeta)                                                             |     1 |     2 | low      |
| D17 | A direct hint update can be overwritten by a turn that started earlier                                                                      | src/store/turn.ts:43 (tick)                                                                   |     1 |     4 | medium   |
| D18 | Wrapping reverses the order of a neighboring group that dissolves                                                                           | src/store/wrap.ts:274 (restoreWrappedSlot)                                                    |     1 |     4 | medium   |
| D19 | A single move can record an intermediate undo snapshot before the tab is activated                                                          | src/store/move/settle.ts:42 (settle)                                                          |     1 |     1 | medium   |
| D20 | Disposing one store subscription removes another registration of the same callback                                                          | src/store/store.ts:483 (subscribe)                                                            |     1 |     2 | low      |
| D21 | Equivalent size hints trigger changes when their properties are in a different order                                                        | src/store/patches.ts:72 (setHints)                                                            |     1 |     3 | low      |
| D22 | Transactions accept async callbacks but end before the awaited mutations run                                                                | src/store/store.ts:508 (transact)                                                             |     1 |     2 | medium   |
| D23 | Stacking into an existing stack can dissolve it before activation and throw after the source has moved                                      | src/store/wrap.ts:108 (stackNodes)                                                            |     2 |     1 | medium   |
| D24 | patchPlacement and patchActivity silently drop an own __proto__ key                                                                         | src/store/patches.ts:50 (patchPlacement), src/store/patches.ts:142 (patchActivity)            |     2 |     2 | low      |
| D25 | A pin clamped from a deleted slot can take the wrapper's inherited slot                                                                     | src/store/wrap.ts:275 (restoreWrappedSlot)                                                    |     2 |     1 | medium   |
| D26 | withLocksSuspended accepts an async callback and restores locks at the first await                                                          | src/store/store.ts:396 (withLocksSuspended)                                                   |     2 |     1 | medium   |
| D27 | Tabs registered by the stack's registration listener overwrite its declared active tab                                                      | src/store/move/settle.ts:176 (showArrival)                                                    |     2 |     1 | low      |
| D28 | Clearing activity can keep a key inherited by the replacement bag                                                                           | src/store/patches.ts:111 (setActivity)                                                        |     2 |     3 | low      |
| D29 | A batch move can throw after it has already lifted the surviving member of a pinned group, leaving a partial move                           | src/store/move/settle.ts:42 (settle)                                                          |     3 |     2 | high     |
| D30 | Wrap validation refuses a safe wrap whenever an inner group could dissolve                                                                  | src/store/wrap.ts:244 (assertWrapKeepsTarget)                                                 |     3 |     2 | medium   |
| D31 | An immediate turn skips the history transaction its documentation promises                                                                  | src/store/turn.ts:28 (turnTo)                                                                 |     3 |     1 | medium   |
| D32 | A batch reorder can split a run of nodes even when consecutive slots are free                                                               | src/store/store.ts:227 (moveNodes)                                                            |     3 |     1 | medium   |
| D33 | Restoring held slots in clampPins can leave a ContainerHost serving a stale child order after a move                                        | src/store/move/settle.ts:120 (clampPins)                                                      |     4 |     1 | medium   |
| D34 | StoreEvents describes synchronous truth transitions as published events                                                                     | src/store.ts:44 (StoreEvents)                                                                 |     – |     0 | low      |
| D35 | A grid drop at the same child-order index leaves the old cell in place                                                                      | src/store.ts:560 (moveNode), src/store.ts:791 (moveNodes), src/store.ts:954 (reorderInParent) |     – |     0 | medium   |
| D36 | A batch can straddle a pin even when a contiguous run fits after it                                                                         | src/store.ts:782 (moveNodes)                                                                  |     – |     0 | medium   |
| D37 | Structural moves publish a child's new membership before a dwelling parent publishes its updated order                                      | src/store.ts:550 (moveNode)                                                                   |     – |     0 | medium   |
| D38 | Reordering a pinned child changes its pin without emitting the pin event                                                                    | src/store.ts:962 (reorderInParent)                                                            |     – |     0 | medium   |
| D39 | A transit listener can invalidate a move's cycle check                                                                                      | src/store/move/move-node.ts:61 (moveNode)                                                     |     – |     0 | medium   |
| D40 | A batch move that leaves the pane in its original slot announces that it moved                                                              | src/store/move/move-nodes.ts:148 (moveNodes)                                                  |     – |     0 | low      |
| D41 | Replacing the full child order skips the focused pane's reorder announcement                                                                | src/store/move/reorder.ts:114 (setChildOrder)                                                 |     – |     0 | low      |
| D42 | A synchronous move observer that moves the node again lets the outer move finish against a stale parent, leaving the node in two containers | src/store/move/move-node.ts:61 (moveNode)                                                     |     – |     0 | high     |
| D43 | A batch move can insert a tab that was deleted mid-batch into the destination's child order                                                 | src/store/move/move-nodes.ts:100 (moveNodes)                                                  |     – |     0 | high     |
| D44 | A direct child-order replacement leaves a warmed layout stale until the change is published                                                 | src/store/move/reorder.ts:114 (setChildOrder)                                                 |     – |     0 | medium   |
| D45 | Removing the destination during a move's release leaves moved children parented to a missing node                                           | src/store/move/move-node.ts:62 (moveNode), src/store/move/move-nodes.ts:100 (moveNodes)       |     – |     0 | medium   |
| D46 | A transaction-begin listener can invalidate a batch move's source, leaving a child listed twice                                             | src/store/move/move-nodes.ts:93 (moveNodes)                                                   |     – |     0 | medium   |
| D47 | A single move within the same parent is reported as a cross-parent move and runs transit                                                    | src/store/move/move-node.ts:105 (moveNode)                                                    |     – |     0 | medium   |
| D48 | A nested reorder during pin clamping can leave a pin at the wrong index                                                                     | src/store/move/reorder.ts:125 (setChildOrder)                                                 |     – |     0 | medium   |
| D49 | A batch move ignores a destination lock that its transaction-begin listener sets                                                            | src/store/move/move-nodes.ts:94 (moveNodes)                                                   |     – |     0 | medium   |
| D50 | Flushing during a transit callback publishes a pane that is in neither parent's order                                                       | src/store/move/move-node.ts:73 (moveNode)                                                     |     – |     0 | medium   |
| D51 | A resize lock applied during transit leaves a move half-finished                                                                            | src/store/move/move-node.ts:128 (moveOne)                                                     |     – |     0 | high     |
| D52 | Batch moves silently ignore the destination placement patch                                                                                 | src/store/move/move-nodes.ts:153 (moveNodes)                                                  |     – |     0 | medium   |
| D53 | A pin observer can make a reorder throw after the order has already changed                                                                 | src/store/move/reorder.ts:69 (reorderInParent)                                                |     – |     0 | medium   |
