# store_1: saturation

Repeated blind reviews of the area `store_1` (10 files, 1383 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.2%). The next defect should cost about $0.16. `skulkr scour report store_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $0.54 |    $0.04 |     3.1 |
|   2 | codex  |       13 |   6 |       20 |  14 |   6 |       28.2 |    8.2 |    29.0% | $0.65 |    $0.06 |     3.0 |
|   3 | codex  |       11 |   4 |       24 |  14 |   6 |       34.9 |   10.9 |    25.8% | $0.53 |    $0.07 |     2.5 |
|   4 | codex  |       10 |   3 |       27 |  14 |   8 |       36.2 |    9.2 |    21.1% | $0.46 |    $0.08 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       37 |       45.4 |    8.4 |    18.2% |       – |
| all sources | Chao2     |         7 |       37 |        4.0 |    8.4 |    18.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Unregistering a node never transitions its lifecycle to destroyed                                                                           | src/store.ts:479 (detachAndRemove)                                                            |     – |     0 | medium   |
| D2  | Repeating a lifecycle request throws despite the documented no-op behavior                                                                  | src/store.ts:1594 (showNode), src/store.ts:1616 (hideNode)                                    |     – |     0 | medium   |
| D3  | Focus transition listeners can leave two nodes focused                                                                                      | src/store.ts:1810 (#focusInner)                                                               |     – |     0 | high     |
| D4  | A grid drop at the same child-order index leaves the old cell in place                                                                      | src/store.ts:560 (moveNode), src/store.ts:791 (moveNodes), src/store.ts:954 (reorderInParent) |     – |     0 | medium   |
| D5  | A batch can straddle a pin even when a contiguous run fits after it                                                                         | src/store.ts:782 (moveNodes)                                                                  |     2 |     2 | medium   |
| D6  | Updating an array-shaped strategy config turns it into a plain object                                                                       | src/store.ts:1324 (updateContainerConfig)                                                     |     – |     0 | medium   |
| D7  | Disabling pinning clears pins through an arrange lock                                                                                       | src/store.ts:1505 (setAllowsPinning)                                                          |     – |     0 | medium   |
| D8  | Registration can introduce a pin in a container that disallows pinning                                                                      | src/store.ts:356 (registerNode)                                                               |     – |     0 | medium   |
| D9  | StoreEvents describes synchronous truth transitions as published events                                                                     | src/store.ts:44 (StoreEvents)                                                                 |     – |     0 | low      |
| D10 | Structural moves publish a child's new membership before a dwelling parent publishes its updated order                                      | src/store.ts:550 (moveNode)                                                                   |     – |     0 | medium   |
| D11 | Reordering a pinned child changes its pin without emitting the pin event                                                                    | src/store.ts:962 (reorderInParent)                                                            |     – |     0 | medium   |
| D12 | A focus listener that reparents the target makes focus throw after the move                                                                 | src/store/focus/focus.ts:32 (focusNode)                                                       |     1 |     2 | medium   |
| D13 | A focus listener can make the outer raise bury the final focus target                                                                       | src/store/focus/focus.ts:32 (focusNode)                                                       |     1 |     2 | medium   |
| D14 | A node that replaces focus during blur can leave the focused ID pointing at a blurred node                                                  | src/store/focus/focus.ts:98 (focusInner)                                                      |     1 |     2 | medium   |
| D15 | Focus succession reports a choice that a blur listener can remove before it is applied                                                      | src/store/focus/succession.ts:41 (succeedFocus)                                               |     1 |     4 | medium   |
| D16 | An unregister cascade can leave a child registered under a deleted parent                                                                   | src/store/lifecycle.ts:185 (unregisterNodeInner)                                              |     1 |     3 | high     |
| D17 | Hiding the active tab can move focus to a different tab that is not rendered                                                                | src/store/lifecycle.ts:147 (hideNode)                                                         |     1 |     2 | medium   |
| D18 | A succession policy can send focus into an unrelated hidden subtree                                                                         | src/store/focus/succession.ts:36 (succeedFocus)                                               |     1 |     4 | medium   |
| D19 | Unregister skips cleanup once the public lifecycle machine has already reached destroyed                                                    | src/store/lifecycle.ts:80 (unregisterNode)                                                    |     1 |     1 | medium   |
| D20 | Tabs registered by a stack's registration listener bypass the initial population rule                                                       | src/store/lifecycle.ts:73 (registerSnapshotNode)                                              |     1 |     4 | medium   |
| D21 | An async callback typechecks as a transaction but commits its later changes outside it                                                      | src/store/core.ts:127 (transact)                                                              |     1 |     2 | medium   |
| D22 | A transit listener can invalidate a move's cycle check                                                                                      | src/store/move/move-node.ts:61 (moveNode)                                                     |     1 |     1 | medium   |
| D23 | A batch move that leaves the pane in its original slot announces that it moved                                                              | src/store/move/move-nodes.ts:148 (moveNodes)                                                  |     1 |     1 | low      |
| D24 | Replacing the full child order skips the focused pane's reorder announcement                                                                | src/store/move/reorder.ts:114 (setChildOrder)                                                 |     1 |     1 | low      |
| D25 | A synchronous move observer that moves the node again lets the outer move finish against a stale parent, leaving the node in two containers | src/store/move/move-node.ts:61 (moveNode)                                                     |     2 |     2 | high     |
| D26 | A batch move can insert a tab that was deleted mid-batch into the destination's child order                                                 | src/store/move/move-nodes.ts:100 (moveNodes)                                                  |     2 |     1 | high     |
| D27 | A panel with an empty-string ID stays focused when another panel is focused                                                                 | src/store/focus/focus.ts:95 (focusInner)                                                      |     2 |     1 | low      |
| D28 | Ancestors with empty-string IDs skip the stack fallback and automatic cleanup when a node is hidden                                         | src/store/lifecycle.ts:145 (hideNode)                                                         |     2 |     1 | low      |
| D29 | A direct child-order replacement leaves a warmed layout stale until the change is published                                                 | src/store/move/reorder.ts:114 (setChildOrder)                                                 |     2 |     3 | medium   |
| D30 | Disabling pinning can unpin a child that has already left the container                                                                     | src/store/container.ts:175 (setAllowsPinning)                                                 |     2 |     1 | medium   |
| D31 | Disabling pinning announces completion while children still hold pins                                                                       | src/store/container.ts:175 (setAllowsPinning)                                                 |     3 |     2 | medium   |
| D32 | Unregistering the active tab can move focus to a different tab from the one shown                                                           | src/store/lifecycle.ts:179 (unregisterNodeInner)                                              |     3 |     1 | medium   |
| D33 | Removing the destination during a move's release leaves moved children parented to a missing node                                           | src/store/move/move-node.ts:62 (moveNode), src/store/move/move-nodes.ts:100 (moveNodes)       |     3 |     1 | medium   |
| D34 | Ensuring an already-existing container throws under an arrange lock                                                                         | src/store/container.ts:116 (ensureContainer)                                                  |     3 |     1 | low      |
| D35 | Registering a node again under an ID that was unregistered leaves a lifecycle record stuck in destroyed in the store                        | src/store/lifecycle.ts:36 (registerSnapshotNode)                                              |     4 |     1 | medium   |
| D36 | Hiding a panel still moves focus away even after a listener has reopened it synchronously                                                   | src/store/lifecycle.ts:144 (hideNode)                                                         |     4 |     1 | low      |
| D37 | A transaction-begin listener can invalidate a batch move's source, leaving a child listed twice                                             | src/store/move/move-nodes.ts:93 (moveNodes)                                                   |     4 |     1 | medium   |
