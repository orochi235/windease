# core.node-machines: saturation

Repeated blind reviews of the area `core.node-machines` (12 files, 1470 lines) at the frozen commit
`47810625ac`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report core.node-machines` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       24 |        5.0 |   10.0 |    16.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                   | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | A throwing initial pixel-ratio callback leaves a media-query listener installed                                                      | src/pixel-ratio.ts:59 (observePixelRatio)               |     1 |     3 | medium   |
| D2  | The core pixel-ratio module reads browser globals                                                                                    | src/pixel-ratio.ts:21 (observePixelRatio)               |     1 |     5 | low      |
| D3  | Config equality can match an own key against an inherited property                                                                   | src/same-config.ts:20 (sameConfig)                      |     1 |     3 | low      |
| D4  | Directional move planning ignores lock suspension                                                                                    | src/move.ts:39 (resolveMove)                            |     1 |     2 | low      |
| D5  | The documented directional move example fails when checked with strict null checks                                                   | src/move.ts:17 (ResolveMoveInput)                       |     1 |     3 | low      |
| D6  | Rect documentation promises a depth field can be omitted when the type requires it                                                   | src/layout-types.ts:14 (Rect)                           |     1 |     3 | low      |
| D7  | NodeHints documentation tells strip users that aspect is ignored                                                                     | src/node.ts:41 (NodeHints)                              |     1 |     3 | low      |
| D8  | Removing a Zone's config prop clears gesture-owned configuration                                                                     | src/reconcile.ts:102 (configPatch)                      |     1 |     3 | medium   |
| D9  | Batch insertion splits a moving run around a pin even when it fits together                                                          | src/pinning.ts:72 (placeRunRespectingPins)              |     1 |     5 | medium   |
| D10 | Keyboard move advertises an action when a pinned end pane blocks all movement                                                        | src/move.ts:60 (resolveMove)                            |     1 |     3 | medium   |
| D11 | Preview results discard the strategy's declared affordance metadata type                                                             | src/layout-types.ts:630 (LayoutStrategy.getDropPreview) |     1 |     3 | low      |
| D12 | Config reconciliation treats inherited keys as declared keys                                                                         | src/reconcile.ts:107 (configPatch)                      |     2 |     1 | low      |
| D13 | Pin reconciliation can check the wrong parent's lock after a move                                                                    | src/reconcile.ts:49 (reconcilePinned)                   |     2 |     2 | medium   |
| D14 | A directional move can throw after resolving against a stale source parent                                                           | src/move.ts:37 (resolveMove)                            |     2 |     2 | medium   |
| D15 | The placement contract says a strip gutter clears the fixed size it writes                                                           | src/layout-types.ts:87 (LayoutItem.placement)           |     2 |     1 | low      |
| D16 | A directional move treats an empty-string parent ID as if the node had no parent                                                     | src/move.ts:37 (resolveMove)                            |     3 |     1 | low      |
| D17 | Pin reconciliation can skip a newly registered child                                                                                 | src/reconcile.ts:49 (reconcilePinned)                   |     3 |     1 | medium   |
| D18 | A custom sort that leaves out an observed child produces an invalid childOrder permutation                                           | src/reconcile.ts:166 (reconcileChildOrder)              |     3 |     1 | medium   |
| D19 | The LayoutNode type hides sizing hints that its adapter returns, so strategies cannot see them                                       | src/layout-types.ts:135 (LayoutNode)                    |     4 |     2 | low      |
| D20 | The LayoutNode contract sends strategy authors to the wrong input shape                                                              | src/layout-types.ts:127 (LayoutNode)                    |     4 |     1 | low      |
| D21 | Changing the declared grid row tracks re-asserts the column config and undoes a column seam drag                                     | src/reconcile.ts:117 (configPatch)                      |     4 |     1 | medium   |
| D22 | The documented NodeHints.order layout hint never reaches a strategy                                                                  | src/node.ts:88 (NodeHints.order)                        |     4 |     1 | low      |
| D23 | Config comparison treats configs that differ only in Date values inside custom strategy options as equal, so the updates are dropped | src/same-config.ts:11 (sameConfig)                      |     5 |     1 | medium   |
| D24 | A directional move can carry a pane into a parent that its visible position never pointed to                                         | src/move.ts:51 (resolveMove)                            |     5 |     1 | medium   |
