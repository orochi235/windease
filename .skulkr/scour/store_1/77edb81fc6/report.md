# store_1: saturation

Repeated blind reviews of the area `store_1` (10 files, 1383 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.11. `skulkr scour report store_1` rewrites this file from the ledger.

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
|   5 | codex  |       13 |  10 |       37 |  22 |   9 |       58.5 |   21.5 |    29.9% | $0.50 |    $0.07 |     2.4 |
|   6 | codex  |       13 |   5 |       43 |  23 |  12 |       61.4 |   18.4 |    25.7% | $0.63 |    $0.08 |     3.0 |
|   7 | codex  |       10 |   0 |       43 |  19 |  12 |       55.9 |   12.9 |    18.7% | $0.56 |    $0.09 |     2.6 |
|   8 | codex  |       13 |   9 |       52 |  28 |  11 |       83.2 |   31.2 |    26.0% | $0.44 |    $0.08 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        11 |       61 |        8.0 |   25.6 |    23.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Unregistering a node never transitions its lifecycle to destroyed                                                                           | src/store.ts:479 (detachAndRemove)                                                            |     – |     0 | medium   |
| D2  | Repeating a lifecycle request throws despite the documented no-op behavior                                                                  | src/store.ts:1594 (showNode), src/store.ts:1616 (hideNode)                                    |     – |     0 | medium   |
| D3  | Focus transition listeners can leave two nodes focused                                                                                      | src/store.ts:1810 (#focusInner)                                                               |     6 |     3 | high     |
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
| D14 | A node that replaces focus during blur can leave the focused ID pointing at a blurred node                                                  | src/store/focus/focus.ts:98 (focusInner)                                                      |     1 |     3 | medium   |
| D15 | Focus succession reports a choice that a blur listener can remove before it is applied                                                      | src/store/focus/succession.ts:41 (succeedFocus)                                               |     1 |     4 | medium   |
| D16 | An unregister cascade can leave a child registered under a deleted parent                                                                   | src/store/lifecycle.ts:185 (unregisterNodeInner)                                              |     1 |     3 | high     |
| D17 | Hiding the active tab can move focus to a different tab that is not rendered                                                                | src/store/lifecycle.ts:147 (hideNode)                                                         |     1 |     2 | medium   |
| D18 | A succession policy can send focus into an unrelated hidden subtree                                                                         | src/store/focus/succession.ts:36 (succeedFocus)                                               |     1 |     5 | medium   |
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
| D36 | Hiding a panel still moves focus away even after a listener has reopened it synchronously                                                   | src/store/lifecycle.ts:144 (hideNode)                                                         |     4 |     5 | medium   |
| D37 | A transaction-begin listener can invalidate a batch move's source, leaving a child listed twice                                             | src/store/move/move-nodes.ts:93 (moveNodes)                                                   |     4 |     5 | medium   |
| D38 | A successor policy that redirects focus has its choice lost                                                                                 | src/store/focus/succession.ts:41 (succeedFocus)                                               |     5 |     3 | medium   |
| D39 | Unregistering a focused subtree can leave a removed node's focus machine in the focused state                                               | src/store/lifecycle.ts:258 (detachAndRemove)                                                  |     5 |     1 | medium   |
| D40 | Unregistering from a throttle pending listener can leave a dangling root or child link                                                      | src/store/lifecycle.ts:70 (registerSnapshotNode)                                              |     5 |     3 | high     |
| D41 | Synchronous machine listeners can reverse a lifecycle transition, so the store's lifecycle events report a state that no longer holds       | src/store/lifecycle.ts:141 (hideNode)                                                         |     5 |     1 | medium   |
| D42 | A single move within the same parent is reported as a cross-parent move and runs transit                                                    | src/store/move/move-node.ts:105 (moveNode)                                                    |     5 |     1 | medium   |
| D43 | A nested reorder during pin clamping can leave a pin at the wrong index                                                                     | src/store/move/reorder.ts:125 (setChildOrder)                                                 |     5 |     3 | medium   |
| D44 | A batch move ignores a destination lock that its transaction-begin listener sets                                                            | src/store/move/move-nodes.ts:94 (moveNodes)                                                   |     5 |     1 | medium   |
| D45 | An unregister cascade can destroy a descendant that its begin listener locked                                                               | src/store/lifecycle.ts:102 (unregisterNode)                                                   |     5 |     2 | medium   |
| D46 | A strategy change reports that the state was cleared after a listener has already initialized the new strategy's state                      | src/store/container.ts:102 (setStrategy)                                                      |     5 |     3 | medium   |
| D47 | Focus can raise a pane after its parent has disabled automatic raising                                                                      | src/store/focus/focus.ts:37 (focusNode)                                                       |     5 |     2 | low      |
| D48 | A focus listener can reverse a focus transition so a later store event reports a transition that no longer holds                            | src/store/focus/focus.ts:113 (focusInner)                                                     |     6 |     1 | medium   |
| D49 | A reentrant show or hide emits a lifecycle transition whose from and to states are identical                                                | src/store/lifecycle.ts:119 (showNode)                                                         |     6 |     1 | medium   |
| D50 | The imperative README example registers a child before its parent exists                                                                    | src/store/lifecycle.ts:53 (registerSnapshotNode)                                              |     6 |     1 | medium   |
| D51 | Staggered publication exposes a child order that contains a registration not yet published                                                  | src/store/lifecycle.ts:71 (registerSnapshotNode)                                              |     6 |     2 | medium   |
| D52 | Flushing during a transit callback publishes a pane that is in neither parent's order                                                       | src/store/move/move-node.ts:73 (moveNode)                                                     |     6 |     2 | medium   |
| D53 | Removing a container leaves its container-only locks armed                                                                                  | src/store/container.ts:147 (removeContainer)                                                  |     8 |     1 | medium   |
| D54 | Hiding a pane through its published lifecycle machine bypasses the store and leaves the hidden pane focused                                 | src/store/lifecycle.ts:84 (registerSnapshotNode)                                              |     8 |     1 | medium   |
| D55 | An observer can remove the move destination's container capability mid-move                                                                 | src/store/container.ts:134 (removeContainer)                                                  |     8 |     1 | high     |
| D56 | A resize lock applied during transit leaves a move half-finished                                                                            | src/store/move/move-node.ts:128 (moveOne)                                                     |     8 |     1 | high     |
| D57 | Batch moves silently ignore the destination placement patch                                                                                 | src/store/move/move-nodes.ts:153 (moveNodes)                                                  |     8 |     1 | medium   |
| D58 | A pin observer can make a reorder throw after the order has already changed                                                                 | src/store/move/reorder.ts:69 (reorderInParent)                                                |     8 |     1 | medium   |
| D59 | Disabling pinning lets a child moved to another container keep its pin there                                                                | src/store/container.ts:205 (setAllowsPinning)                                                 |     8 |     1 | medium   |
| D60 | Driving the public focus machines directly bypasses the store's single-focus invariant                                                      | src/store/focus/focus.ts:25 (focusNode)                                                       |     8 |     1 | medium   |
| D61 | When a machine subscriber redirects focus, a real focus transition is never emitted                                                         | src/store/focus/focus.ts:117 (focusInner)                                                     |     8 |     1 | medium   |
