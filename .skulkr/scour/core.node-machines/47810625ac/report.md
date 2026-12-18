# core.node-machines: saturation

Repeated blind reviews of the area `core.node-machines` (14 files, 1470 lines) at the frozen commit
`47810625ac`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D91 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report core.node-machines` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.23 |    $0.02 |     1.7 |
|   2 | codex  |       14 |   4 |       15 |   5 |  10 |       15.6 |    0.6 |     4.0% | $0.45 |    $0.05 |     2.2 |
|   3 | codex  |       14 |   3 |       18 |   5 |   4 |       20.1 |    2.1 |     6.9% | $0.45 |    $0.06 |     2.0 |
|   4 | codex  |        7 |   4 |       22 |   9 |   4 |       29.6 |    7.6 |    15.1% | $0.44 |    $0.07 |     2.8 |
|   5 | codex  |        5 |   2 |       24 |  10 |   5 |       32.0 |    8.0 |    15.7% | $0.39 |    $0.08 |     2.3 |
|   6 | codex  |        7 |   6 |       30 |  16 |   5 |       51.3 |   21.3 |    24.5% | $0.34 |    $0.08 |     2.0 |
|   7 | codex  |        7 |   3 |       33 |  17 |   7 |       50.7 |   17.7 |    23.4% | $0.40 |    $0.08 |     2.3 |
|   8 | codex  |        7 |   2 |       35 |  16 |   9 |       47.4 |   12.4 |    19.4% | $0.39 |    $0.09 |     2.1 |
|   9 | codex  |        9 |   5 |       40 |  21 |   9 |       61.8 |   21.8 |    24.6% | $0.56 |    $0.09 |     3.1 |
|  10 | codex  |        5 |   1 |       41 |  21 |  10 |       60.8 |   19.8 |    23.7% | $0.42 |    $0.10 |     2.3 |
|  11 | codex  |        6 |   2 |       43 |  23 |   9 |       69.7 |   26.7 |    25.4% | $0.33 |    $0.10 |     1.8 |
|  12 | codex  |        7 |   5 |       48 |  28 |   9 |       87.9 |   39.9 |    29.4% | $0.49 |    $0.10 |     2.7 |
|  13 | codex  |        6 |   5 |       53 |  33 |   9 |      108.8 |   55.8 |    32.9% | $0.42 |    $0.10 |     2.2 |
|  14 | codex  |       11 |   5 |       58 |  33 |  14 |       94.1 |   36.1 |    29.0% | $0.57 |    $0.10 |     3.2 |
|  15 | codex  |        8 |   3 |       61 |  35 |  12 |      108.6 |   47.6 |    29.0% | $0.52 |    $0.10 |     2.8 |
|  16 | codex  |        8 |   2 |       63 |  36 |  12 |      113.6 |   50.6 |    28.0% | $0.50 |    $0.11 |     2.8 |
|  17 | codex  |        9 |   1 |       64 |  35 |  12 |      112.0 |   48.0 |    25.4% | $0.42 |    $0.11 |     2.2 |
|  18 | codex  |        6 |   4 |       68 |  39 |  12 |      127.9 |   59.9 |    27.3% | $0.47 |    $0.11 |     2.3 |
|  19 | codex  |        7 |   4 |       72 |  42 |  13 |      136.3 |   64.3 |    28.0% | $0.46 |    $0.11 |     2.4 |
|  20 | codex  |        8 |   4 |       76 |  44 |  14 |      141.7 |   65.7 |    27.8% | $0.50 |    $0.11 |     2.3 |
|  21 | codex  |        8 |   3 |       79 |  45 |  15 |      143.3 |   64.3 |    27.0% | $0.51 |    $0.12 |     2.5 |
|  22 | codex  |        7 |   3 |       82 |  47 |  15 |      152.3 |   70.3 |    27.2% | $0.49 |    $0.12 |     2.4 |
|  23 | codex  |        6 |   0 |       82 |  45 |  16 |      142.5 |   60.5 |    25.1% | $0.45 |    $0.12 |     2.2 |
|  24 | codex  |        7 |   4 |       86 |  48 |  17 |      150.9 |   64.9 |    25.7% | $0.43 |    $0.12 |     3.6 |
|  25 | codex  |        6 |   1 |       87 |  45 |  21 |      133.3 |   46.3 |    23.2% | $0.56 |    $0.13 |     6.2 |
|  26 | codex  |        5 |   1 |       88 |  46 |  18 |      144.5 |   56.5 |    23.2% | $0.39 |    $0.13 |     4.0 |
|  27 | codex  |        7 |   0 |       88 |  45 |  18 |      142.2 |   54.2 |    21.9% | $0.45 |    $0.14 |     3.5 |
|  28 | codex  |        7 |   2 |       90 |  47 |  18 |      149.2 |   59.2 |    22.2% | $0.59 |    $0.14 |     3.7 |
|  29 | codex  |        9 |   7 |       97 |  54 |  18 |      175.2 |   78.2 |    24.5% | $0.58 |    $0.14 |     3.2 |
|  30 | codex  |        6 |   2 |       99 |  53 |  21 |      163.7 |   64.7 |    23.3% | $0.60 |    $0.14 |     3.0 |
|  31 | codex  |        9 |   2 |      101 |  52 |  21 |      163.3 |   62.3 |    22.0% | $0.68 |    $0.14 |     3.7 |
|  32 | codex  |        6 |   0 |      101 |  51 |  21 |      161.0 |   60.0 |    21.1% | $0.47 |    $0.15 |     2.4 |
|  33 | codex  |        6 |   1 |      102 |  52 |  21 |      164.4 |   62.4 |    21.0% | $0.60 |    $0.15 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       27.8 |   12.8 |    19.8% |       – |
| all sources | Chao2     |        33 |      102 |       33.0 |   62.4 |    21.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                                     | where                                                        | first | codex | severity |
|------|------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1   | A throwing initial pixel-ratio callback leaves a media-query listener installed                                                                            | src/pixel-ratio.ts:59 (observePixelRatio)                    |     1 |     3 | medium   |
| D2   | The core pixel-ratio module reads browser globals                                                                                                          | src/pixel-ratio.ts:21 (observePixelRatio)                    |     1 |    33 | medium   |
| D3   | Config equality can match an own key against an inherited property                                                                                         | src/same-config.ts:20 (sameConfig)                           |     1 |     3 | low      |
| D4   | Directional move planning ignores lock suspension                                                                                                          | src/move.ts:39 (resolveMove)                                 |     1 |     2 | low      |
| D5   | The documented directional move example fails when checked with strict null checks                                                                         | src/move.ts:17 (ResolveMoveInput)                            |     1 |     3 | low      |
| D6   | Rect documentation promises a depth field can be omitted when the type requires it                                                                         | src/layout-types.ts:14 (Rect)                                |     1 |     3 | low      |
| D7   | NodeHints documentation tells strip users that aspect is ignored                                                                                           | src/node.ts:41 (NodeHints)                                   |     1 |     3 | low      |
| D8   | Removing a Zone's config prop clears gesture-owned configuration                                                                                           | src/reconcile.ts:102 (configPatch)                           |     1 |     3 | medium   |
| D9   | Batch insertion splits a moving run around a pin even when it fits together                                                                                | src/pinning.ts:72 (placeRunRespectingPins)                   |     1 |     5 | medium   |
| D10  | Keyboard move advertises an action when a pinned end pane blocks all movement                                                                              | src/move.ts:60 (resolveMove)                                 |     1 |     2 | medium   |
| D11  | Preview results discard the strategy's declared affordance metadata type                                                                                   | src/layout-types.ts:630 (LayoutStrategy.getDropPreview)      |     1 |     3 | low      |
| D12  | Config reconciliation treats inherited keys as declared keys                                                                                               | src/reconcile.ts:107 (configPatch)                           |     2 |     1 | low      |
| D13  | Pin reconciliation can check the wrong parent's lock after a move                                                                                          | src/reconcile.ts:49 (reconcilePinned)                        |     2 |     2 | medium   |
| D14  | A directional move can throw after resolving against a stale source parent                                                                                 | src/move.ts:37 (resolveMove)                                 |     2 |     2 | medium   |
| D15  | The placement contract says a strip gutter clears the fixed size it writes                                                                                 | src/layout-types.ts:87 (LayoutItem.placement)                |     2 |     1 | low      |
| D16  | A directional move treats an empty-string parent ID as if the node had no parent                                                                           | src/move.ts:37 (resolveMove)                                 |     3 |     1 | low      |
| D17  | Pin reconciliation can skip a newly registered child                                                                                                       | src/reconcile.ts:49 (reconcilePinned)                        |     3 |     1 | medium   |
| D18  | A custom sort that leaves out an observed child produces an invalid childOrder permutation                                                                 | src/reconcile.ts:166 (reconcileChildOrder)                   |     3 |     1 | medium   |
| D19  | The LayoutNode type hides sizing hints that its adapter returns, so strategies cannot see them                                                             | src/layout-types.ts:135 (LayoutNode)                         |     4 |     2 | low      |
| D20  | The LayoutNode contract sends strategy authors to the wrong input shape                                                                                    | src/layout-types.ts:127 (LayoutNode)                         |     4 |     1 | low      |
| D21  | Changing the declared grid row tracks re-asserts the column config and undoes a column seam drag                                                           | src/reconcile.ts:117 (configPatch)                           |     4 |     1 | medium   |
| D22  | The documented NodeHints.order layout hint never reaches a strategy                                                                                        | src/node.ts:88 (NodeHints.order)                             |     4 |     1 | low      |
| D23  | Config comparison treats configs that differ only in Date values inside custom strategy options as equal, so the updates are dropped                       | src/same-config.ts:11 (sameConfig)                           |     5 |     1 | medium   |
| D24  | A directional move can carry a pane into a parent that its visible position never pointed to                                                               | src/move.ts:51 (resolveMove)                                 |     5 |     1 | medium   |
| D25  | Keyboard transfers leave the dragged pane's measured size out of the target's acceptance check                                                             | src/move.ts:86 (resolveMove), src/move.ts:114 (applyMove)    |     6 |     2 | medium   |
| D26  | Directional reorder gets stuck when the pane sits right after a pinned sibling                                                                             | src/move.ts:78 (resolveMove)                                 |     6 |     1 | medium   |
| D27  | Transit machine subscribers see idle state while a cross-parent move is between parents                                                                    | src/machines/transit.ts:16 (createTransitMachine)            |     6 |     1 | medium   |
| D28  | Removing a declared tracks bag from config erases live track sizes the declaration never owned                                                             | src/reconcile.ts:137 (configPatch)                           |     6 |     3 | medium   |
| D29  | Reconciling a declared pin throws once its container has lost a sibling                                                                                    | src/reconcile.ts:70 (reconcilePinned)                        |     6 |     2 | medium   |
| D30  | Split preview inputs can request a cell that the host then discards                                                                                        | src/layout-types.ts:331 (LayoutPreview)                      |     6 |     2 | low      |
| D31  | Shift+Arrow keyboard move bypasses a controlled child order                                                                                                | src/move.ts:109 (applyMove)                                  |     7 |     2 | medium   |
| D32  | A fast drop preview cannot lay out handles for hidden children                                                                                             | src/layout-types.ts:671 (LayoutStrategy.getDropPreview)      |     7 |     1 | low      |
| D33  | A stateful strategy can receive undefined where its type promises state                                                                                    | src/layout-types.ts:524 (LayoutStrategy)                     |     7 |     1 | medium   |
| D34  | applyMove applies a previously resolved reorder without checking the node is still in that parent, so it can reorder the node inside a different container | src/move.ts:104 (applyMove)                                  |     8 |     1 | medium   |
| D35  | applyMove does not check the plan again, so a saved move plan throws if a lock changes between resolving and applying it                                   | src/move.ts:104 (applyMove)                                  |     8 |     1 | medium   |
| D36  | The first config declaration overwrites track sizes that were resized independently before it                                                              | src/reconcile.ts:117 (configPatch)                           |     9 |     3 | medium   |
| D37  | Destroying through the raw lifecycle capability leaves the terminal node registered in the store                                                           | src/node.ts:93 (LifecycleCap)                                |     9 |     2 | medium   |
| D38  | Raw transit commands can leave the transit state so that the next move's transition sequence is invalid                                                    | src/node.ts:96 (TransitCap)                                  |     9 |     1 | low      |
| D39  | Applying a keyboard move plan later can move a different node that was registered under the same id                                                        | src/move.ts:123 (applyMove)                                  |     9 |     6 | medium   |
| D40  | The NodeKind documentation does not say that kind affects drop acceptance                                                                                  | src/node.ts:20 (NodeKind)                                    |     9 |     1 | low      |
| D41  | While publication is throttled, repeated keyboard moves resolve against stale order and can undo each other                                                | src/move.ts:73 (resolveMove)                                 |    10 |     1 | medium   |
| D42  | A keyboard transfer into another parent reports a target slot held by a pinned child, where the pane cannot land                                           | src/move.ts:113 (resolveMove)                                |    11 |     1 | medium   |
| D43  | A saved keyboard move plan is applied at its stored index without checking that the order has not changed, so the pane takes a different pane's slot       | src/move.ts:75 (resolveMove), src/move.ts:130 (applyMove)    |    11 |     1 | medium   |
| D44  | Shift+Arrow keyboard move reorders siblings inside a container whose lock forbids accept or drag-out                                                       | src/move.ts:103 (resolveMove), src/move.ts:162 (applyMove)   |    12 |     1 | medium   |
| D45  | A deferred keyboard transfer still takes a slot after the target pane has been hidden                                                                      | src/move.ts:178 (applyMove)                                  |    12 |     1 | medium   |
| D46  | A Date used as a whole strategy config is turned into an empty object when the config updates                                                              | src/same-config.ts:5 (isRecord)                              |    12 |     1 | low      |
| D47  | A dormant layout strategy can veto a keyboard transfer into a CSS-flow zone                                                                                | src/move.ts:125 (resolveMove), src/move.ts:195 (applyMove)   |    12 |     1 | medium   |
| D48  | A keyboard transfer plan reports the slot from before pruning when the move empties a nested group                                                         | src/move.ts:52 (transferSlot), src/move.ts:124 (resolveMove) |    12 |     1 | low      |
| D49  | Keyboard move resolution proposes cross-parent transfers that the controlled departure policy will then refuse                                             | src/move.ts:73 (resolveMove)                                 |    13 |     5 | medium   |
| D50  | Config comparison treats configs that differ only in a RegExp value inside custom strategy options as equal, so the change is silently dropped             | src/same-config.ts:21 (sameConfig)                           |    13 |     2 | low      |
| D51  | A deferred keyboard reorder can move the pane in the opposite direction                                                                                    | src/move.ts:175 (applyMove)                                  |    13 |     5 | medium   |
| D52  | Keyboard moves can use a pane that was hidden after planning                                                                                               | src/move.ts:175 (applyMove), src/move.ts:203 (applyMove)     |    13 |     4 | medium   |
| D53  | Saved keyboard reorders ignore a changed sibling-reorder policy                                                                                            | src/move.ts:172 (applyMove)                                  |    13 |     5 | medium   |
| D54  | A deferred keyboard reorder still commits after the neighbouring destination pane has been hidden                                                          | src/move.ts:178 (applyMove)                                  |    14 |     4 | medium   |
| D55  | LayoutStrategy.reduce drops the strategy's declared affordance metadata type                                                                               | src/layout-types.ts:591 (LayoutStrategy.reduce)              |    14 |     1 | low      |
| D56  | A deferred sibling move still skips past a pin that was released after planning                                                                            | src/move.ts:178 (applyMove)                                  |    14 |     3 | medium   |
| D57  | NodeHints documentation tells justified-layout callers their aspect hint is ignored                                                                        | src/node.ts:56 (NodeHints.turn)                              |    14 |     2 | low      |
| D58  | LayoutItem.natural documentation describes valid direct measurements as unavailable                                                                        | src/layout-types.ts:86 (LayoutItem.natural)                  |    14 |     1 | low      |
| D59  | Config reconciliation brings back removed inner settings when a sibling setting changes                                                                    | src/reconcile.ts:126 (configPatch)                           |    15 |     1 | low      |
| D60  | Split previews accept insertion fields that the split path then discards                                                                                   | src/layout-types.ts:343 (LayoutPreview)                      |    15 |     2 | low      |
| D61  | Hint reconciliation has no way to remove a single declared hint                                                                                            | src/reconcile.ts:81 (reconcileHints)                         |    15 |     2 | medium   |
| D62  | A nested config option kept from an earlier declaration can shadow a new flat config declaration of the same setting                                       | src/reconcile.ts:132 (configPatch)                           |    16 |     1 | medium   |
| D63  | Strategy documentation promises a container flag that the LayoutItem input type does not have                                                              | src/layout-types.ts:68 (LayoutItem)                          |    16 |     1 | low      |
| D64  | The documented transit state graph leaves out the transition that every reparent goes through                                                              | src/machines/transit.ts:16 (createTransitMachine)            |    17 |     1 | low      |
| D65  | A cross-parent drop can remove its own projected wrapper                                                                                                   | src/pinning.ts:167 (projectWrappedOrder)                     |    18 |     1 | medium   |
| D66  | A saved move can still target a tab that the layout has withheld                                                                                           | src/move.ts:227 (applyMove)                                  |    18 |     2 | medium   |
| D67  | Transfer plans advertise the slot from before the source group prunes                                                                                      | src/move.ts:156 (resolveMove)                                |    18 |     1 | low      |
| D68  | Overflow documentation gives conflicting units for the right and bottom                                                                                    | src/layout-types.ts:370 (Overflow)                           |    18 |     1 | low      |
| D69  | Switching a declared config setting from a scalar to an object can write deletion markers into the stored config                                           | src/reconcile.ts:106 (reconcileContainerConfig)              |    19 |     1 | low      |
| D70  | A saved keyboard transfer still moves a pane out of a group that was hidden after planning                                                                 | src/move.ts:200 (applyMove)                                  |    19 |     1 | medium   |
| D71  | A strategy can declare required state with no initializer, so it receives undefined state and crashes at its first layout                                  | src/layout-types.ts:538 (LayoutStrategy)                     |    19 |     8 | medium   |
| D72  | Layout hooks are typed to receive an options record, but the public node config can pass a scalar                                                          | src/layout-types.ts:554 (LayoutStrategy.layout)              |    19 |     1 | low      |
| D73  | Config equality treats configs that differ only in Map or Set option values as equal, so those changes are silently dropped                                | src/same-config.ts:24 (sameConfig)                           |    20 |     2 | medium   |
| D74  | Switching a declared config from nested wrapper options to flat options throws away the live grid track sizes                                              | src/reconcile.ts:157 (configPatch)                           |    20 |     3 | medium   |
| D75  | Directional move resolution can advertise a tab that its stack has already replaced                                                                        | src/move.ts:142 (resolveMove)                                |    20 |     2 | medium   |
| D76  | Removing a pager's declared inner options moves its live options into a bag that nothing reads                                                             | src/reconcile.ts:157 (configPatch)                           |    20 |     2 | medium   |
| D77  | Switching a grid wrapper's declared options from flat to nested discards the live resized track sizes                                                      | src/reconcile.ts:136 (configPatch)                           |    21 |     3 | medium   |
| D78  | A sibling keyboard reorder skips the acceptance rules that a pointer reorder must pass                                                                     | src/move.ts:158 (resolveMove), src/move.ts:234 (applyMove)   |    21 |     1 | medium   |
| D79  | When declared pins collide, every reconcile republishes the sibling order even though it has not changed                                                   | src/reconcile.ts:73 (reconcilePinned)                        |    21 |     1 | medium   |
| D80  | Keyboard reordering is blocked under an arrange lock that still allows pointer reordering                                                                  | src/move.ts:161 (resolveMove)                                |    22 |     1 | medium   |
| D81  | A keyboard transfer can still commit after a transaction listener has invalidated its plan                                                                 | src/move.ts:291 (applyMove)                                  |    22 |     1 | medium   |
| D82  | Directional moves skip the capacity limit of a destination's attached strategy when there is no duplicate registry                                         | src/move.ts:185 (resolveMove)                                |    22 |     1 | medium   |
| D83  | Adding inner config drops live options for strategies that have no config spec                                                                             | src/reconcile.ts:194 (reconcileOptions)                      |    24 |     3 | medium   |
| D84  | A keyboard transfer still commits after release listeners have invalidated its destination plan                                                            | src/move.ts:315 (applyMove)                                  |    24 |     5 | medium   |
| D85  | Pane depth normalization can put a lower pane's handle above a higher pane                                                                                 | src/paint-rank.ts:29 (placedPaintDepths)                     |    24 |     5 | medium   |
| D86  | Config equality treats strategy configs that differ only in URL values as equal                                                                            | src/same-config.ts:58 (sameConfig)                           |    24 |     5 | low      |
| D87  | Without a DragProvider, the keyboard move acceptance check loses the pane's measured sizes                                                                 | src/move.ts:129 (admitsMove)                                 |    25 |     1 | medium   |
| D88  | Reconfiguring an inner wrapper's declared options discards a live track resize                                                                             | src/reconcile.ts:227 (reconcileOptions)                      |    26 |     2 | medium   |
| D89  | Moving an unchanged grid track declaration between flat and inner wrapper config discards the live resized track sizes                                     | src/reconcile.ts:180 (reconcileOptions)                      |    28 |     1 | medium   |
| D90  | resolveMove offers a move for a tab that applyMove already treats as hidden                                                                                | src/move.ts:154 (resolveMove)                                |    28 |     1 | medium   |
| D91  | A fractional affordance depth can paint a seam above the pane that should cover it                                                                         | src/paint-rank.ts:31 (placedPaint)                           |    29 |     5 | medium   |
| D92  | Headless layout and focus each work out a different set of visible children                                                                                | src/run-strategy.ts:55 (runStrategyForContainer)             |    29 |     5 | medium   |
| D93  | A headless layout that is rolled back still changes how focus passes to the next child later                                                               | src/run-strategy.ts:55 (runStrategyForContainer)             |    29 |     4 | medium   |
| D94  | Keyboard moves skip the admission rules of a known headless strategy                                                                                       | src/move.ts:123 (policyWorld)                                |    29 |     5 | medium   |
| D95  | Switching to nested options can bring back a flat track declaration that was being ignored                                                                 | src/reconcile.ts:218 (scopedConfigPatch)                     |    29 |     1 | low      |
| D96  | Nested config patches drop an own __proto__ key that was explicitly supplied                                                                               | src/reconcile.ts:292 (configPatch)                           |    29 |     1 | low      |
| D97  | Config equality treats changes to opaque strategy option objects as no change, so the updates are dropped                                                  | src/same-config.ts:85 (sameConfig)                           |    29 |     2 | medium   |
| D98  | Flattening a config declared through two nested wrappers into flat options discards the live resized grid track sizes                                      | src/reconcile.ts:238 (scopedConfigPatch)                     |    30 |     1 | medium   |
| D99  | A keyboard (Shift+Arrow) reorder still commits under the documented arrange lock that should forbid it                                                     | src/move.ts:203 (resolveMove)                                |    30 |     2 | low      |
| D100 | A turned pane can size itself from its content height inside a horizontal strip                                                                            | src/node.ts:60 (NodeHints.sizing)                            |    31 |     1 | low      |
| D101 | Declaring a pin on a grid child can erase the cell it already holds                                                                                        | src/reconcile.ts:77 (reconcilePinned)                        |    31 |     1 | medium   |
| D102 | Adding nested icon options to a declared config can silently disable the grid's track handles                                                              | src/reconcile.ts:206 (scopedConfigPatch)                     |    33 |     1 | medium   |
