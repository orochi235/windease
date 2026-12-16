# container-host: saturation

Repeated blind reviews of the area `container-host` (10 files, 1300 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D125 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report container-host` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       15 |  14 |       15 |  15 |   0 |          – |      – |        – | $0.49 |    $0.03 |     2.2 |
|   2 | codex  |       18 |   5 |       20 |   8 |  12 |       21.3 |    1.3 |     6.3% | $0.59 |    $0.05 |     3.2 |
|   3 | codex  |       16 |   3 |       23 |   8 |   6 |       26.6 |    3.6 |     9.7% | $0.51 |    $0.07 |     2.4 |
|   4 | codex  |       13 |  12 |       36 |  21 |   6 |       63.6 |   27.6 |    29.4% | $0.45 |    $0.06 |     2.5 |
|   5 | codex  |       13 |   6 |       42 |  21 |  12 |       56.7 |   14.7 |    22.7% | $0.48 |    $0.06 |     3.1 |
|   6 | codex  |       12 |   2 |       44 |  20 |  10 |       60.7 |   16.7 |    20.3% | $0.49 |    $0.07 |     3.1 |
|   7 | codex  |        8 |   6 |       52 |  28 |  10 |       85.6 |   33.6 |    27.8% | $0.42 |    $0.07 |     3.4 |
|   8 | codex  |        7 |   3 |       55 |  27 |  14 |       77.8 |   22.8 |    24.2% | $0.48 |    $0.07 |     2.7 |
|   9 | codex  |       11 |   3 |       59 |  28 |  14 |       83.9 |   24.9 |    23.3% | $0.43 |    $0.07 |     2.6 |
|  10 | codex  |        9 |   4 |       64 |  33 |  13 |      101.7 |   37.7 |    26.6% | $0.58 |    $0.08 |     3.5 |
|  11 | codex  |       13 |   6 |       70 |  36 |  15 |      109.3 |   39.3 |    26.4% | $0.55 |    $0.08 |     3.4 |
|  12 | codex  |       10 |   5 |       75 |  40 |  16 |      120.8 |   45.8 |    28.2% | $0.53 |    $0.08 |     2.8 |
|  13 | codex  |       10 |  10 |       85 |  50 |  16 |      157.1 |   72.1 |    33.4% | $0.62 |    $0.08 |     3.1 |
|  14 | codex  |       10 |   4 |       89 |  48 |  22 |      137.6 |   48.6 |    29.5% | $0.56 |    $0.08 |     2.9 |
|  15 | codex  |       10 |   3 |       92 |  48 |  21 |      143.2 |   51.2 |    27.9% | $0.64 |    $0.08 |     3.5 |
|  16 | codex  |       11 |   1 |       93 |  46 |  19 |      145.2 |   52.2 |    25.1% | $0.49 |    $0.09 |     2.6 |
|  17 | codex  |       10 |   2 |       95 |  46 |  19 |      147.4 |   52.4 |    23.6% | $0.64 |    $0.09 |     3.6 |
|  18 | codex  |       11 |  11 |      106 |  57 |  19 |      186.8 |   80.7 |    28.0% | $0.57 |    $0.09 |     2.9 |
|  19 | codex  |       10 |   6 |      112 |  59 |  23 |      183.7 |   71.7 |    27.5% | $0.58 |    $0.09 |     2.9 |
|  20 | codex  |       12 |   2 |      114 |  55 |  25 |      171.5 |   57.5 |    24.1% | $0.58 |    $0.09 |     2.9 |
|  21 | codex  |       15 |   5 |      119 |  59 |  21 |      197.9 |   78.9 |    24.5% | $0.67 |    $0.10 |     3.8 |
|  22 | codex  |        9 |   0 |      119 |  56 |  23 |      184.1 |   65.1 |    22.3% | $0.61 |    $0.10 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       24 |       34.0 |   10.0 |    14.6% |       – |
| all sources | Chao2     |        25 |      147 |       22.0 |   56.2 |    20.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                     | where                                                          | first | codex | severity |
|------|----------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1   | A resize of a pinned controlled pane throws after writing the proposed size                                                | src/container-host.ts:654 (#divertControlled)                  |     – |     0 | high     |
| D2   | Throttling lets controlled resize writes escape without a callback                                                         | src/container-host.ts:649 (#divertControlled)                  |     – |     0 | medium   |
| D3   | The controlled placement callback can run before sibling proposals have been restored                                      | src/container-host.ts:656 (#divertControlled)                  |     – |     0 | medium   |
| D4   | React can leave a discarded host subscribed to the store                                                                   | src/container-host.ts:196 (constructor)                        |     – |     0 | medium   |
| D5   | Host destruction leaves pointer listeners installed                                                                        | src/container-host.ts:561 (observePointer)                     |     1 |     1 | medium   |
| D6   | Pointer-sensitive layouts use screen pixels at non-identity zoom                                                           | src/container-host.ts:557 (observePointer)                     |     – |     0 | medium   |
| D7   | The core host reads DOM geometry and owns browser observers and listeners                                                  | src/container-host.ts:327 (observe)                            |     9 |     1 | medium   |
| D8   | Layout initializes strategy state with less item data than dispatch does                                                   | src/container-host.ts:920 (#compute)                           |     – |     0 | medium   |
| D9   | A non-rendered floating handle still accepts reducer events                                                                | src/container-host.ts:709 (dispatchAffordance)                 |     – |     0 | medium   |
| D10  | The dispatch layout omits the pointer that generated its visible affordances                                               | src/container-host.ts:699 (dispatchAffordance)                 |     – |     0 | medium   |
| D11  | Removing and recreating an imperatively measured child reuses its old size                                                 | src/container-host.ts:365 (#writeNatural)                      |     – |     0 | medium   |
| D12  | An old natural-size teardown can clear a replacement observation                                                           | src/container-host.ts:396 (observeNatural)                     |     – |     0 | medium   |
| D13  | A synchronous arrival can run the strategy that the destination just replaced                                              | src/container-host.ts:776 (#land)                              |     – |     0 | medium   |
| D14  | Scroll disappears from a layout snapshot when no strategy is registered                                                    | src/container-host.ts:912 (#compute)                           |     – |     0 | low      |
| D15  | A split preview ignores updated split options while the pointer stays at the same position                                 | src/container-host.ts:481 (setPreview)                         |     – |     0 | medium   |
| D16  | After a strategy switch, the old cached layout can be returned in the same tick                                            | src/container-host.ts:214 (#wire)                              |     – |     0 | medium   |
| D17  | Removing a scroll binding leaves its old offset in the layout                                                              | src/container-host.ts:432 (observeScroll)                      |     – |     0 | medium   |
| D18  | Controlled placement lets synchronous store observers see transient edits                                                  | src/container-host.ts:732 (dispatchAffordance)                 |     – |     0 | medium   |
| D19  | A failed split preview can make the dragged child disappear from the layout                                                | src/container-host.ts:970 (#compute)                           |     – |     0 | medium   |
| D20  | Destroying a host keeps its controlled placement callbacks alive                                                           | src/container-host.ts:807 (destroy)                            |     – |     0 | medium   |
| D21  | Switching strategy can skip validating the config the new strategy inherits                                                | src/container-host.ts:842 (#checkConfig)                       |     – |     0 | low      |
| D22  | In a batch move, the page numbers of arriving nodes change where the batch lands                                           | src/container-host.ts:784 (#land)                              |     4 |     1 | medium   |
| D23  | Updating an incoming preview item keeps the old cached preview geometry                                                    | src/container-host/inputs.ts:60 (setPreview)                   |     1 |     3 | medium   |
| D24  | The fast preview path drops the caller's reorder flag                                                                      | src/container-host/compute.ts:139 (compute)                    |     1 |     2 | medium   |
| D25  | A successful split preview can be published as an ordinary layout                                                          | src/container-host/compute.ts:179 (compute)                    |     1 |     3 | medium   |
| D26  | A reserved pin proposal can leave the preceding pane resized                                                               | src/container-host/placement.ts:108 (applyPlacements)          |     1 |     3 | medium   |
| D27  | An external preview stays stale when its source node's hints change                                                        | src/container-host/wire.ts:74 (wire)                           |     1 |     3 | medium   |
| D28  | The arrival hook does not get the inputs it needs to classify the arriving child                                           | src/container-host/strategy-calls.ts:99 (land)                 |     1 |     1 | medium   |
| D29  | A detached host keeps returning stale snapshots after its inputs change                                                    | src/container-host/state.ts:88 (invalidate)                    |     1 |     2 | medium   |
| D30  | Placement writes for a controlled child skip validation                                                                    | src/container-host/placement.ts:58 (writePlacement)            |     1 |     2 | medium   |
| D31  | A rejected resize proposal still commits the affordance's state                                                            | src/container-host/strategy-calls.ts:64 (dispatchAffordance)   |     1 |     3 | medium   |
| D32  | A flow container still answers strategy cell queries and accepts strategy gestures                                         | src/container-host/strategy-calls.ts:13 (cellAt)               |     1 |     3 | medium   |
| D33  | During a pending strategy swap, the outgoing strategy can still write state                                                | src/container-host/strategy-calls.ts:73 (command)              |     1 |     3 | medium   |
| D34  | Split previews throw away content measurements from the same container                                                     | src/container-host/compute.ts:83 (applySplitPreview)           |     1 |     1 | medium   |
| D35  | A persisted null state is replaced by the strategy's initial state                                                         | src/container-host/state.ts:113 (currentState)                 |     1 |     3 | medium   |
| D36  | Hosts share the empty layout's mutable result collections                                                                  | src/container-host/compute.ts:27 (EMPTY)                       |     1 |     3 | low      |
| D37  | Teardown returned for an older placement-control registration removes a newer registration for the same child              | src/container-host/placement.ts:46 (registerPlacementControl)  |     2 |     2 | medium   |
| D38  | Cell hit testing reads a stale grid that layout has already replaced                                                       | src/container-host/strategy-calls.ts:18 (cellAt)               |     2 |     2 | medium   |
| D39  | First-time setup notifies layout subscribers before any snapshot has been read                                             | src/container-host/state.ts:88 (invalidate)                    |     2 |     1 | low      |
| D40  | Collapse geometry goes stale when drag acceptance changes mid-drag                                                         | src/container-host/inputs.ts:90 (setDrag)                      |     2 |     1 | medium   |
| D41  | A throttled arrival bypasses a wrapped strategy's landing hook                                                             | src/container-host/strategy-calls.ts:99 (land)                 |     2 |     2 | medium   |
| D42  | Placement controls registered for a removed child stay live and intercept gestures on a replacement child with the same id | src/container-host/wire.ts:62 (wire)                           |     3 |     1 | medium   |
| D43  | Moving a content-sized pane out and back in within one update stops its natural-size measurement                           | src/container-host/wire.ts:89 (wire)                           |     3 |     1 | medium   |
| D44  | A placement owner can lock the parent during the controlled callback, and the same gesture still writes strategy state     | src/container-host/strategy-calls.ts:65 (dispatchAffordance)   |     3 |     1 | medium   |
| D45  | A split preview mutates the strategy's placement map in place                                                              | src/container-host/compute.ts:92 (applySplitPreview)           |     4 |     3 | medium   |
| D46  | Destroy skips DOM bindings that were installed while the host was detached, so they stay live                              | src/container-host/host.ts:269 (destroy)                       |     4 |     3 | medium   |
| D47  | A split preview throws away the explicit incoming item the caller supplied                                                 | src/container-host/compute.ts:80 (applySplitPreview)           |     4 |     1 | low      |
| D48  | Destroy clears natural sizes but does not invalidate the cached layout computed from them                                  | src/container-host/host.ts:273 (destroy)                       |     4 |     3 | low      |
| D49  | A controlled pane loses its placement control after it is moved out and straight back                                      | src/container-host/wire.ts:107 (wire)                          |     4 |     3 | medium   |
| D50  | Undo drops placement controls for panes that stay mounted                                                                  | src/container-host/wire.ts:69 (wire)                           |     4 |     2 | medium   |
| D51  | Cell hit-testing ignores the strategy's initial state when no state is stored                                              | src/container-host/strategy-calls.ts:33 (cellAt)               |     4 |     1 | medium   |
| D52  | Uncontrolled placement patches can partly commit when a placement event locks another pane during the apply                | src/container-host/placement.ts:112 (applyPlacements)          |     4 |     3 | medium   |
| D53  | A gesture that changes both placement and state leaves the placement committed when the reduction step fails               | src/container-host/strategy-calls.ts:69 (dispatchAffordance)   |     4 |     2 | medium   |
| D54  | A single affordance dispatch can create two history steps                                                                  | src/container-host/placement.ts:116 (applyPlacements)          |     4 |     1 | medium   |
| D55  | An empty incoming container loses its collapsed extent in an insertion preview                                             | src/container-host/state.ts:125 (incomingLayoutItem)           |     4 |     1 | medium   |
| D56  | An incoming preview keeps a stale lock after the dragged node is locked                                                    | src/container-host/wire.ts:139 (wire)                          |     4 |     2 | low      |
| D57  | A throttled strategy swap can lay out the new strategy before the swap is published                                        | src/container-host/compute.ts:111 (compute)                    |     5 |     1 | medium   |
| D58  | Promoting a node to a container leaves an attached host stale until publication                                            | src/container-host/wire.ts:58 (wire)                           |     5 |     1 | low      |
| D59  | Split previews size the outer slot from the old pane's size hints                                                          | src/container-host/compute.ts:173 (compute)                    |     5 |     1 | medium   |
| D60  | A split preview separates the two halves of a scrolled sticky pane                                                         | src/container-host/compute.ts:190 (compute)                    |     5 |     2 | medium   |
| D61  | Reusing the same viewport measurement object can leave placement geometry stale                                            | src/container-host/inputs.ts:37 (setViewport)                  |     5 |     1 | low      |
| D62  | A stale placement writer can resize a pane after it moves to a new parent                                                  | src/container-host/placement.ts:67 (writePlacement)            |     5 |     1 | medium   |
| D63  | A resize proposal that was rejected can still be published to the controlled placement owner                               | src/container-host/placement.ts:119 (applyPlacements)          |     6 |     1 | medium   |
| D64  | A move batch reaches the landing hook as separate single arrivals, so the batch context is lost                            | src/container-host/wire.ts:131 (wire)                          |     6 |     1 | medium   |
| D65  | Empty panes can stay collapsed when drop acceptance changes during a drag                                                  | src/container-host.ts:562 (setDrag)                            |     – |     0 | medium   |
| D66  | A reserved placement key that fails later leaves an affordance only partly applied                                         | src/container-host.ts:692 (#applyPlacements)                   |     7 |     1 | medium   |
| D67  | Preview updates throw away changes to the incoming pane's layout data                                                      | src/container-host.ts:535 (setPreview)                         |     – |     0 | medium   |
| D68  | The grid fast-preview path loses the explicit reorder flag                                                                 | src/container-host.ts:987 (#compute)                           |     – |     0 | low      |
| D69  | Moving a mounted pane away and back can permanently lose its content measurement                                           | src/container-host.ts:317 (#wire)                              |     – |     0 | medium   |
| D70  | A command can write the old strategy's state into the strategy that replaced it                                            | src/container-host.ts:807 (command)                            |     – |     0 | medium   |
| D71  | Strategy state that is null gets replaced with the initial state on every read                                             | src/container-host.ts:855 (#currentState)                      |     – |     0 | medium   |
| D72  | Split previews that succeed can be reported as ordinary layouts                                                            | src/container-host.ts:1027 (#compute)                          |     – |     0 | medium   |
| D73  | Destroying a host leaves its cached pointer, scroll and natural measurements visible in the layout                         | src/container-host.ts:860 (destroy)                            |     7 |     2 | low      |
| D74  | Split previews ignore the panes' size hints                                                                                | src/container-host.ts:933 (#applySplitPreview)                 |     – |     0 | medium   |
| D75  | The split preview can use a different axis than the group it commits                                                       | src/container-host.ts:933 (#applySplitPreview)                 |     – |     0 | low      |
| D76  | A leaf newly promoted to a container can return the cached layout from its old leaf shape                                  | src/container-host.ts:281 (#wire)                              |     – |     0 | low      |
| D77  | A seam can restore placement into a pane that has since moved to another container                                         | src/container-host.ts:679 (writePlacement)                     |    10 |     1 | medium   |
| D78  | The fast grid preview path keeps a group in the layout even though the drop will remove it                                 | src/container-host/compute.ts:90 (compute)                     |     7 |     5 | medium   |
| D79  | Affordance dispatch uses the live strategy together with stale published geometry                                          | src/container-host/strategy-calls.ts:60 (dispatchAffordance)   |     7 |     4 | high     |
| D80  | A throttled render-mode change can leave the host stuck in its old mode                                                    | src/container-host/wire.ts:56 (wire)                           |     7 |     3 | medium   |
| D81  | Scrolling a wrapper element leaves pointer-driven layout at the old content-space point                                    | src/container-host/dom.ts:160 (observePointer)                 |     7 |     3 | medium   |
| D82  | The next-page command can miss a page that already exists in the store                                                     | src/container-host/strategy-calls.ts:117 (command)             |     7 |     1 | medium   |
| D83  | Cell picking can test occupancy on a different page from the one on screen                                                 | src/container-host/strategy-calls.ts:36 (cellAt)               |     7 |     2 | medium   |
| D84  | A placement listener that removes the second pane mid-seam-gesture leaves the first pane's resize committed alone          | src/container-host/placement.ts:139 (applyPlacements)          |     8 |     3 | medium   |
| D85  | A chrome padding change made through an ancestor class does not re-measure the pane, leaving its natural size stale        | src/container-host/dom.ts:109 (observeNatural)                 |     8 |     1 | medium   |
| D86  | Passing the same scroll point object again mutates the published layout in place without notifying subscribers             | src/container-host/inputs.ts:43 (setScroll)                    |     8 |     2 | medium   |
| D87  | Hosts without throttling skip intermediate frames of animated turns                                                        | src/container-host/wire.ts:22 (wire)                           |     9 |     1 | medium   |
| D88  | Destroy keeps the drag preview, so a destroyed host that is reattached shows the old preview again                         | src/container-host/host.ts:285 (destroy)                       |     9 |     1 | medium   |
| D89  | Hosts share one default scroll object, so editing it in one layout changes the scroll of every host that uses the default  | src/container-host/state.ts:69 (createHostState)               |     9 |     1 | low      |
| D90  | After a view change, pointer-driven layouts keep using the previous view transform                                         | src/container-host/host.ts:159 (ContainerHost.setView)         |    10 |     2 | medium   |
| D91  | A cell preview can keep a displacement priority that no longer applies after the preview is updated                        | src/container-host/inputs.ts:60 (setPreview)                   |    10 |     2 | medium   |
| D92  | The typed ContainerHost.cellAt signature does not expose displacement priority to callers                                  | src/container-host/host.ts:267 (ContainerHost.cellAt)          |    10 |     2 | low      |
| D93  | The collapse cache can collide when a different empty group becomes the open one                                           | src/container-host/inputs.ts:100 (collapseKey)                 |    10 |     1 | low      |
| D94  | A lock set by a transaction-begin listener does not stop a pending seam resize from being written                          | src/container-host/placement.ts:139 (applyPlacements)          |    11 |     1 | medium   |
| D95  | Flow containers still execute strategy commands that should be hidden                                                      | src/container-host/strategy-calls.ts:148 (command)             |    11 |     1 | medium   |
| D96  | An attached flow host runs the dormant strategy's landing hook on arrival                                                  | src/container-host/strategy-calls.ts:170 (land)                |    11 |     1 | medium   |
| D97  | A departure hook can still mutate strategy state after the host is destroyed                                               | src/container-host/wire.ts:122 (wire)                          |    11 |     1 | low      |
| D98  | A pane that becomes controlled at transaction begin still gets its placement written directly                              | src/container-host/placement.ts:153 (applyPlacements)          |    11 |     1 | low      |
| D99  | A lock change on an ancestor of the target leaves a cached structural preview stale                                        | src/container-host/wire.ts:162 (wire)                          |    11 |     1 | medium   |
| D100 | A destroyed host still delivers strategy actions through affordance dispatch                                               | src/container-host/strategy-calls.ts:169 (dispatchAffordance)  |    12 |     1 | medium   |
| D101 | Raising a desktop window can move a locked window when only one coordinate is given explicitly                             | src/container-host/strategy-calls.ts:25 (holdRaisedPlacement)  |    12 |     1 | medium   |
| D102 | Passing the same pointer point object again suppresses layout updates                                                      | src/container-host/inputs.ts:89 (setPointer)                   |    12 |     1 | medium   |
| D103 | Passing the same natural measurement object again suppresses layout updates                                                | src/container-host/inputs.ts:21 (writeNatural)                 |    12 |     1 | medium   |
| D104 | Raising a tiled pane can turn a locked sibling into a floating pane                                                        | src/container-host/strategy-calls.ts:55 (holdRaisedPlacement)  |    12 |     1 | medium   |
| D105 | Hiding an incoming drag source leaves its cached preview visible                                                           | src/container-host/wire.ts:116 (wire)                          |    13 |     5 | medium   |
| D106 | Ancestor scrolling leaves pointer-driven layout centered on stale coordinates                                              | src/container-host/dom.ts:149 (observePointer)                 |    13 |     4 | medium   |
| D107 | A headless pointer survives host teardown and reattachment                                                                 | src/container-host/host.ts:312 (destroy)                       |    13 |     5 | low      |
| D108 | Fast preview drops a source measurement when the caller supplies an item without natural size                              | src/container-host/compute.ts:141 (compute)                    |    13 |     4 | medium   |
| D109 | Installing a placement owner during an atomic desktop reorder lets half the operation commit                               | src/container-host/placement.ts:158 (applyPlacements)          |    13 |     3 | medium   |
| D110 | Grid's fast insertion preview displaces a pane from its pinned slot                                                        | src/container-host/compute.ts:131 (compute)                    |    13 |     3 | medium   |
| D111 | A change to a child's activity can leave a filtered layout stale                                                           | src/container-host/wire.ts:101 (wire)                          |    13 |     3 | medium   |
| D112 | Drag-dependent collapse changes can leave an incoming preview at the wrong extent                                          | src/container-host/inputs.ts:102 (collapseKey)                 |    13 |     1 | medium   |
| D113 | An already detached host can still write desktop placement during a raise                                                  | src/container-host/strategy-calls.ts:26 (holdRaisedPlacement)  |    13 |     1 | medium   |
| D114 | A strategy change at transaction begin can commit a seam patch from the outgoing strategy                                  | src/container-host/placement.ts:147 (applyPlacements)          |    13 |     4 | medium   |
| D115 | An ancestor transform change leaves a stationary pointer in stale layout coordinates                                       | src/container-host/dom.ts:166 (observePointer)                 |    14 |     3 | medium   |
| D116 | A drop preview keeps the source pane's old natural size after it changes                                                   | src/container-host/inputs.ts:21 (writeNatural)                 |    14 |     3 | medium   |
| D117 | Landing can put a pane on a page the host does not show                                                                    | src/container-host/strategy-calls.ts:304 (land)                |    14 |     2 | medium   |
| D118 | A desktop focus raise writes placement directly and bypasses the controlled placement owner                                | src/container-host/strategy-calls.ts:101 (holdRaisedPlacement) |    14 |     4 | medium   |
| D119 | Changing the drag source group leaves obsolete auto-unsplit geometry cached in the preview                                 | src/container-host/wire.ts:144 (wire)                          |    15 |     1 | medium   |
| D120 | A desktop depth reorder can move a locked window without applying its required position hold                               | src/container-host/placement.ts:157 (applyPlacements)          |    15 |     2 | medium   |
| D121 | Landing a child seeds strategy state with panes this host excludes from layout                                             | src/container-host/strategy-calls.ts:303 (land)                |    15 |     2 | medium   |
| D122 | Changing a view makes the core host measure the DOM directly, breaking DOM independence                                    | src/container-host/host.ts:173 (setView)                       |    16 |     1 | medium   |
| D123 | Fast grid preview leaves a group expanded even though the drop will empty it                                               | src/container-host/compute.ts:92 (compute)                     |    17 |     1 | medium   |
| D124 | A combined placement-and-state affordance commits its placement but discards its state update                              | src/container-host/strategy-calls.ts:255 (dispatchAffordance)  |    17 |     1 | medium   |
| D125 | Max-content measurement can strip an inline width's CSS priority                                                           | src/container-host/dom.ts:24 (maxContentWidth)                 |    18 |     5 | medium   |
| D126 | Max-content width stays stale after size-neutral attribute changes                                                         | src/container-host/dom.ts:151 (observeNatural)                 |    18 |     5 | medium   |
| D127 | Reattaching a headless host carries the previous surface's scroll offset                                                   | src/container-host/host.ts:315 (destroy)                       |    18 |     1 | low      |
| D128 | Reusing a preview request object can leave the previous insertion on screen                                                | src/container-host/inputs.ts:87 (setPreview)                   |    18 |     3 | medium   |
| D129 | Adding a container capability to a child can leave a filtered host's child set stale                                       | src/container-host/wire.ts:113 (wire)                          |    18 |     1 | medium   |
| D130 | Focus-dependent child filters do not refresh on focus changes                                                              | src/container-host/wire.ts:141 (wire)                          |    18 |     5 | medium   |
| D131 | Destroying a source host leaves a destination preview using its discarded measurements                                     | src/container-host/host.ts:324 (destroy)                       |    18 |     5 | medium   |
| D132 | An old gesture can write state into a replacement strategy installation                                                    | src/container-host/strategy-calls.ts:248 (dispatchAffordance)  |    18 |     3 | medium   |
| D133 | A changed natural width for a promoted sibling leaves the drop preview stale                                               | src/container-host/wire.ts:30 (wire)                           |    18 |     4 | medium   |
| D134 | A landing hook can install its state on the strategy that replaced it                                                      | src/container-host/strategy-calls.ts:325 (land)                |    18 |     1 | medium   |
| D135 | A CSS max-width can make max-content measurement report the wrapped width                                                  | src/container-host/dom.ts:25 (maxContentWidth)                 |    18 |     1 | medium   |
| D136 | A config change made at transaction begin lets a seam resize computed on the old axis commit                               | src/container-host/strategy-calls.ts:248 (dispatchAffordance)  |    19 |     3 | medium   |
| D137 | A resize proposal can write placement to a replacement pane that reuses the same ID                                        | src/container-host/placement.ts:159 (applyPlacements)          |    19 |     3 | medium   |
| D138 | A seam resize still commits after a placement observer installs a lock during the apply                                    | src/container-host/placement.ts:165 (applyPlacements)          |    19 |     1 | medium   |
| D139 | Pointer tracking misses ancestor scroll and transform changes across a shadow DOM boundary                                 | src/container-host/dom.ts:206 (observePointer)                 |    19 |     3 | medium   |
| D140 | Fast reorder previews expose the dragged pane's old pinned index                                                           | src/container-host/compute.ts:138 (compute)                    |    19 |     1 | low      |
| D141 | Under throttling, live affordance checks read the published collapse state instead of the live one                         | src/container-host/strategy-calls.ts:126 (liveAffordance)      |    19 |     2 | medium   |
| D142 | Affordance dispatch can deliver a click event to a live drag affordance that shares the same ID                            | src/container-host/strategy-calls.ts:231 (dispatchAffordance)  |    20 |     1 | medium   |
| D143 | An incoming drop preview draws a pane that the destination's child filter excludes                                         | src/container-host/compute.ts:77 (compute)                     |    20 |     1 | medium   |
| D144 | If a resize moves the observed element while the pointer stays still, pointer-driven layout keeps the old coordinates      | src/container-host/dom.ts:203 (observePointer)                 |    21 |     2 | medium   |
| D145 | Controlled placement handles an ordinary JSON placement key wrongly, though uncontrolled placement keeps it                | src/container-host/placement.ts:45 (patchedPlacement)          |    21 |     1 | low      |
| D146 | Locking a nested source group leaves an ancestor's cached prune preview stale                                              | src/container-host/wire.ts:187 (wire)                          |    21 |     2 | medium   |
| D147 | After the strategy changes, raise preservation still writes desktop positions                                              | src/container-host/strategy-calls.ts:96 (holdRaisedPlacement)  |    21 |     2 | medium   |
| D148 | A destroyed host still writes placement directly and goes around its former controlled placement owner                     | src/container-host/host.ts:274 (writePlacement)                |    21 |     1 | medium   |
