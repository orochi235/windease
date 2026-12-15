# core.node-machines: saturation

Repeated blind reviews of the area `core.node-machines` (12 files, 1470 lines) at the frozen commit
`47810625ac`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.13. `skulkr scour report core.node-machines` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.23 |    $0.02 |     1.7 |
|   2 | codex  |       14 |   4 |       15 |   5 |  10 |       15.6 |    0.6 |     4.0% | $0.45 |    $0.05 |     2.2 |
|   3 | codex  |       14 |   3 |       18 |   5 |   4 |       20.1 |    2.1 |     6.9% | $0.45 |    $0.06 |     2.0 |
|   4 | codex  |        7 |   4 |       22 |   9 |   3 |       32.1 |   10.1 |    15.7% | $0.44 |    $0.07 |     2.8 |
|   5 | codex  |        5 |   2 |       24 |  10 |   4 |       34.0 |   10.0 |    16.0% | $0.39 |    $0.08 |     2.3 |
|   6 | codex  |        7 |   6 |       30 |  16 |   4 |       56.7 |   26.7 |    24.7% | $0.34 |    $0.08 |     2.0 |
|   7 | codex  |        7 |   3 |       33 |  16 |   7 |       48.7 |   15.7 |    21.2% | $0.40 |    $0.08 |     2.3 |
|   8 | codex  |        7 |   2 |       35 |  15 |   9 |       45.9 |   10.9 |    17.5% | $0.39 |    $0.09 |     2.1 |
|   9 | codex  |        9 |   5 |       40 |  19 |   8 |       60.1 |   20.1 |    21.0% | $0.56 |    $0.09 |     3.1 |
|  10 | codex  |        5 |   1 |       41 |  19 |   8 |       61.3 |   20.3 |    20.0% | $0.42 |    $0.10 |     2.3 |
|  11 | codex  |        6 |   2 |       43 |  21 |   7 |       71.6 |   28.6 |    21.2% | $0.33 |    $0.10 |     1.8 |
|  12 | codex  |        7 |   5 |       48 |  26 |   7 |       92.3 |   44.3 |    24.8% | $0.49 |    $0.10 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        7 |          – |      – |        – |       – |
| all sources | Chao2     |        12 |       48 |       12.0 |   44.3 |    24.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | A throwing initial pixel-ratio callback leaves a media-query listener installed                                                                            | src/pixel-ratio.ts:59 (observePixelRatio)                    |     1 |     3 | medium   |
| D2  | The core pixel-ratio module reads browser globals                                                                                                          | src/pixel-ratio.ts:21 (observePixelRatio)                    |     1 |    12 | low      |
| D3  | Config equality can match an own key against an inherited property                                                                                         | src/same-config.ts:20 (sameConfig)                           |     1 |     3 | low      |
| D4  | Directional move planning ignores lock suspension                                                                                                          | src/move.ts:39 (resolveMove)                                 |     1 |     2 | low      |
| D5  | The documented directional move example fails when checked with strict null checks                                                                         | src/move.ts:17 (ResolveMoveInput)                            |     1 |     3 | low      |
| D6  | Rect documentation promises a depth field can be omitted when the type requires it                                                                         | src/layout-types.ts:14 (Rect)                                |     1 |     3 | low      |
| D7  | NodeHints documentation tells strip users that aspect is ignored                                                                                           | src/node.ts:41 (NodeHints)                                   |     1 |     3 | low      |
| D8  | Removing a Zone's config prop clears gesture-owned configuration                                                                                           | src/reconcile.ts:102 (configPatch)                           |     1 |     3 | medium   |
| D9  | Batch insertion splits a moving run around a pin even when it fits together                                                                                | src/pinning.ts:72 (placeRunRespectingPins)                   |     1 |     5 | medium   |
| D10 | Keyboard move advertises an action when a pinned end pane blocks all movement                                                                              | src/move.ts:60 (resolveMove)                                 |     1 |     3 | medium   |
| D11 | Preview results discard the strategy's declared affordance metadata type                                                                                   | src/layout-types.ts:630 (LayoutStrategy.getDropPreview)      |     1 |     3 | low      |
| D12 | Config reconciliation treats inherited keys as declared keys                                                                                               | src/reconcile.ts:107 (configPatch)                           |     2 |     1 | low      |
| D13 | Pin reconciliation can check the wrong parent's lock after a move                                                                                          | src/reconcile.ts:49 (reconcilePinned)                        |     2 |     2 | medium   |
| D14 | A directional move can throw after resolving against a stale source parent                                                                                 | src/move.ts:37 (resolveMove)                                 |     2 |     2 | medium   |
| D15 | The placement contract says a strip gutter clears the fixed size it writes                                                                                 | src/layout-types.ts:87 (LayoutItem.placement)                |     2 |     1 | low      |
| D16 | A directional move treats an empty-string parent ID as if the node had no parent                                                                           | src/move.ts:37 (resolveMove)                                 |     3 |     1 | low      |
| D17 | Pin reconciliation can skip a newly registered child                                                                                                       | src/reconcile.ts:49 (reconcilePinned)                        |     3 |     1 | medium   |
| D18 | A custom sort that leaves out an observed child produces an invalid childOrder permutation                                                                 | src/reconcile.ts:166 (reconcileChildOrder)                   |     3 |     1 | medium   |
| D19 | The LayoutNode type hides sizing hints that its adapter returns, so strategies cannot see them                                                             | src/layout-types.ts:135 (LayoutNode)                         |     4 |     2 | low      |
| D20 | The LayoutNode contract sends strategy authors to the wrong input shape                                                                                    | src/layout-types.ts:127 (LayoutNode)                         |     4 |     1 | low      |
| D21 | Changing the declared grid row tracks re-asserts the column config and undoes a column seam drag                                                           | src/reconcile.ts:117 (configPatch)                           |     4 |     1 | medium   |
| D22 | The documented NodeHints.order layout hint never reaches a strategy                                                                                        | src/node.ts:88 (NodeHints.order)                             |     4 |     1 | low      |
| D23 | Config comparison treats configs that differ only in Date values inside custom strategy options as equal, so the updates are dropped                       | src/same-config.ts:11 (sameConfig)                           |     5 |     5 | medium   |
| D24 | A directional move can carry a pane into a parent that its visible position never pointed to                                                               | src/move.ts:51 (resolveMove)                                 |     5 |     1 | medium   |
| D25 | Keyboard transfers leave the dragged pane's measured size out of the target's acceptance check                                                             | src/move.ts:86 (resolveMove), src/move.ts:114 (applyMove)    |     6 |     2 | medium   |
| D26 | Directional reorder gets stuck when the pane sits right after a pinned sibling                                                                             | src/move.ts:78 (resolveMove)                                 |     6 |     1 | medium   |
| D27 | Transit machine subscribers see idle state while a cross-parent move is between parents                                                                    | src/machines/transit.ts:16 (createTransitMachine)            |     6 |     1 | medium   |
| D28 | Removing a declared tracks bag from config erases live track sizes the declaration never owned                                                             | src/reconcile.ts:137 (configPatch)                           |     6 |     3 | medium   |
| D29 | Reconciling a declared pin throws once its container has lost a sibling                                                                                    | src/reconcile.ts:70 (reconcilePinned)                        |     6 |     2 | medium   |
| D30 | Split preview inputs can request a cell that the host then discards                                                                                        | src/layout-types.ts:331 (LayoutPreview)                      |     6 |     3 | low      |
| D31 | Shift+Arrow keyboard move bypasses a controlled child order                                                                                                | src/move.ts:109 (applyMove)                                  |     7 |     2 | medium   |
| D32 | A fast drop preview cannot lay out handles for hidden children                                                                                             | src/layout-types.ts:671 (LayoutStrategy.getDropPreview)      |     7 |     1 | low      |
| D33 | A stateful strategy can receive undefined where its type promises state                                                                                    | src/layout-types.ts:524 (LayoutStrategy)                     |     7 |     5 | medium   |
| D34 | applyMove applies a previously resolved reorder without checking the node is still in that parent, so it can reorder the node inside a different container | src/move.ts:104 (applyMove)                                  |     8 |     1 | medium   |
| D35 | applyMove does not check the plan again, so a saved move plan throws if a lock changes between resolving and applying it                                   | src/move.ts:104 (applyMove)                                  |     8 |     1 | medium   |
| D36 | The first config declaration overwrites track sizes that were resized independently before it                                                              | src/reconcile.ts:117 (configPatch)                           |     9 |     3 | medium   |
| D37 | Destroying through the raw lifecycle capability leaves the terminal node registered in the store                                                           | src/node.ts:93 (LifecycleCap)                                |     9 |     1 | medium   |
| D38 | Raw transit commands can leave the transit state so that the next move's transition sequence is invalid                                                    | src/node.ts:96 (TransitCap)                                  |     9 |     1 | low      |
| D39 | Applying a keyboard move plan later can move a different node that was registered under the same id                                                        | src/move.ts:123 (applyMove)                                  |     9 |     1 | medium   |
| D40 | The NodeKind documentation does not say that kind affects drop acceptance                                                                                  | src/node.ts:20 (NodeKind)                                    |     9 |     1 | low      |
| D41 | While publication is throttled, repeated keyboard moves resolve against stale order and can undo each other                                                | src/move.ts:73 (resolveMove)                                 |    10 |     1 | medium   |
| D42 | A keyboard transfer into another parent reports a target slot held by a pinned child, where the pane cannot land                                           | src/move.ts:113 (resolveMove)                                |    11 |     1 | medium   |
| D43 | A saved keyboard move plan is applied at its stored index without checking that the order has not changed, so the pane takes a different pane's slot       | src/move.ts:75 (resolveMove), src/move.ts:130 (applyMove)    |    11 |     1 | medium   |
| D44 | Shift+Arrow keyboard move reorders siblings inside a container whose lock forbids accept or drag-out                                                       | src/move.ts:103 (resolveMove), src/move.ts:162 (applyMove)   |    12 |     1 | medium   |
| D45 | A deferred keyboard transfer still takes a slot after the target pane has been hidden                                                                      | src/move.ts:178 (applyMove)                                  |    12 |     1 | medium   |
| D46 | A Date used as a whole strategy config is turned into an empty object when the config updates                                                              | src/same-config.ts:5 (isRecord)                              |    12 |     1 | low      |
| D47 | A dormant layout strategy can veto a keyboard transfer into a CSS-flow zone                                                                                | src/move.ts:125 (resolveMove), src/move.ts:195 (applyMove)   |    12 |     1 | medium   |
| D48 | A keyboard transfer plan reports the slot from before pruning when the move empties a nested group                                                         | src/move.ts:52 (transferSlot), src/move.ts:124 (resolveMove) |    12 |     1 | low      |
