# container-host_2: saturation

Repeated blind reviews of the area `container-host_2` (6 files, 1113 lines) at the frozen commit
`fe7d14571b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D110 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report container-host_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.79 |    $0.08 |     3.9 |
|   2 | codex  |        5 |   1 |       11 |   7 |   4 |       14.1 |    3.1 |    21.8% | $0.62 |    $0.13 |     3.1 |
|   3 | codex  |        6 |   3 |       14 |   9 |   3 |       23.0 |    9.0 |    32.1% | $0.55 |    $0.14 |     2.9 |
|   4 | codex  |        6 |   3 |       17 |  10 |   4 |       26.4 |    9.4 |    29.2% | $0.51 |    $0.15 |     2.8 |
|   5 | codex  |        9 |   6 |       23 |  14 |   6 |       36.1 |   13.1 |    32.0% | $0.53 |    $0.13 |     2.5 |
|   6 | codex  |        7 |   2 |       25 |  14 |   7 |       36.7 |   11.7 |    27.1% | $0.73 |    $0.15 |     4.1 |
|   7 | codex  |        8 |   6 |       31 |  18 |   9 |       46.4 |   15.4 |    30.3% | $0.55 |    $0.14 |     2.5 |
|   8 | codex  |       10 |   5 |       37 |  20 |  13 |       50.5 |   13.5 |    27.7% | $0.64 |    $0.13 |     3.3 |
|   9 | codex  |        7 |   3 |       40 |  21 |  13 |       55.1 |   15.1 |    26.7% | $0.64 |    $0.14 |     3.2 |
|  10 | codex  |       10 |   4 |       44 |  24 |  11 |       67.6 |   23.6 |    27.9% | $0.73 |    $0.14 |     3.3 |
|  11 | codex  |        6 |   0 |       44 |  23 |  11 |       65.9 |   21.9 |    25.0% | $0.58 |    $0.16 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        33 |      115 |       11.0 |   54.3 |    24.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                     | where                                                                      | first | codex | severity |
|------|----------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1   | A reserved pin proposal can leave the preceding pane resized                                                               | src/container-host/placement.ts:108 (applyPlacements)                      |     – |     0 | medium   |
| D2   | An external preview stays stale when its source node's hints change                                                        | src/container-host/wire.ts:74 (wire)                                       |     – |     0 | medium   |
| D3   | The arrival hook does not get the inputs it needs to classify the arriving child                                           | src/container-host/strategy-calls.ts:99 (land)                             |     – |     0 | medium   |
| D4   | A detached host keeps returning stale snapshots after its inputs change                                                    | src/container-host/state.ts:88 (invalidate)                                |     – |     0 | medium   |
| D5   | Placement writes for a controlled child skip validation                                                                    | src/container-host/placement.ts:58 (writePlacement)                        |     – |     0 | medium   |
| D6   | A rejected resize proposal still commits the affordance's state                                                            | src/container-host/strategy-calls.ts:64 (dispatchAffordance)               |     – |     0 | medium   |
| D7   | A flow container still answers strategy cell queries and accepts strategy gestures                                         | src/container-host/strategy-calls.ts:13 (cellAt)                           |     – |     0 | medium   |
| D8   | During a pending strategy swap, the outgoing strategy can still write state                                                | src/container-host/strategy-calls.ts:73 (command)                          |     – |     0 | medium   |
| D9   | A persisted null state is replaced by the strategy's initial state                                                         | src/container-host/state.ts:113 (currentState)                             |     – |     0 | medium   |
| D10  | Teardown returned for an older placement-control registration removes a newer registration for the same child              | src/container-host/placement.ts:46 (registerPlacementControl)              |     – |     0 | medium   |
| D11  | Cell hit testing reads a stale grid that layout has already replaced                                                       | src/container-host/strategy-calls.ts:18 (cellAt)                           |     – |     0 | medium   |
| D12  | First-time setup notifies layout subscribers before any snapshot has been read                                             | src/container-host/state.ts:88 (invalidate)                                |     – |     0 | low      |
| D13  | A throttled arrival bypasses a wrapped strategy's landing hook                                                             | src/container-host/strategy-calls.ts:99 (land)                             |     – |     0 | medium   |
| D14  | Placement controls registered for a removed child stay live and intercept gestures on a replacement child with the same id | src/container-host/wire.ts:62 (wire)                                       |     – |     0 | medium   |
| D15  | Moving a content-sized pane out and back in within one update stops its natural-size measurement                           | src/container-host/wire.ts:89 (wire)                                       |     – |     0 | medium   |
| D16  | A placement owner can lock the parent during the controlled callback, and the same gesture still writes strategy state     | src/container-host/strategy-calls.ts:65 (dispatchAffordance)               |     – |     0 | medium   |
| D17  | A controlled pane loses its placement control after it is moved out and straight back                                      | src/container-host/wire.ts:107 (wire)                                      |     – |     0 | medium   |
| D18  | Undo drops placement controls for panes that stay mounted                                                                  | src/container-host/wire.ts:69 (wire)                                       |     – |     0 | medium   |
| D19  | Cell hit-testing ignores the strategy's initial state when no state is stored                                              | src/container-host/strategy-calls.ts:33 (cellAt)                           |     – |     0 | medium   |
| D20  | Uncontrolled placement patches can partly commit when a placement event locks another pane during the apply                | src/container-host/placement.ts:112 (applyPlacements)                      |     – |     0 | medium   |
| D21  | A gesture that changes both placement and state leaves the placement committed when the reduction step fails               | src/container-host/strategy-calls.ts:69 (dispatchAffordance)               |     – |     0 | medium   |
| D22  | A single affordance dispatch can create two history steps                                                                  | src/container-host/placement.ts:116 (applyPlacements)                      |     – |     0 | medium   |
| D23  | An empty incoming container loses its collapsed extent in an insertion preview                                             | src/container-host/state.ts:125 (incomingLayoutItem)                       |     – |     0 | medium   |
| D24  | An incoming preview keeps a stale lock after the dragged node is locked                                                    | src/container-host/wire.ts:139 (wire)                                      |     – |     0 | low      |
| D25  | Promoting a node to a container leaves an attached host stale until publication                                            | src/container-host/wire.ts:58 (wire)                                       |     – |     0 | low      |
| D26  | A stale placement writer can resize a pane after it moves to a new parent                                                  | src/container-host/placement.ts:67 (writePlacement)                        |     – |     0 | medium   |
| D27  | A resize proposal that was rejected can still be published to the controlled placement owner                               | src/container-host/placement.ts:119 (applyPlacements)                      |     – |     0 | medium   |
| D28  | A move batch reaches the landing hook as separate single arrivals, so the batch context is lost                            | src/container-host/wire.ts:131 (wire)                                      |     – |     0 | medium   |
| D29  | Affordance dispatch uses the live strategy together with stale published geometry                                          | src/container-host/strategy-calls.ts:60 (dispatchAffordance)               |     – |     0 | high     |
| D30  | A throttled render-mode change can leave the host stuck in its old mode                                                    | src/container-host/wire.ts:56 (wire)                                       |     – |     0 | medium   |
| D31  | The next-page command can miss a page that already exists in the store                                                     | src/container-host/strategy-calls.ts:117 (command)                         |     – |     0 | medium   |
| D32  | Cell picking can test occupancy on a different page from the one on screen                                                 | src/container-host/strategy-calls.ts:36 (cellAt)                           |     – |     0 | medium   |
| D33  | A placement listener that removes the second pane mid-seam-gesture leaves the first pane's resize committed alone          | src/container-host/placement.ts:139 (applyPlacements)                      |     – |     0 | medium   |
| D34  | Hosts without throttling skip intermediate frames of animated turns                                                        | src/container-host/wire.ts:22 (wire)                                       |     – |     0 | medium   |
| D35  | Hosts share one default scroll object, so editing it in one layout changes the scroll of every host that uses the default  | src/container-host/state.ts:69 (createHostState)                           |     – |     0 | low      |
| D36  | A lock set by a transaction-begin listener does not stop a pending seam resize from being written                          | src/container-host/placement.ts:139 (applyPlacements)                      |     – |     0 | medium   |
| D37  | Flow containers still execute strategy commands that should be hidden                                                      | src/container-host/strategy-calls.ts:148 (command)                         |     – |     0 | medium   |
| D38  | An attached flow host runs the dormant strategy's landing hook on arrival                                                  | src/container-host/strategy-calls.ts:170 (land)                            |     – |     0 | medium   |
| D39  | A departure hook can still mutate strategy state after the host is destroyed                                               | src/container-host/wire.ts:122 (wire)                                      |     – |     0 | low      |
| D40  | A pane that becomes controlled at transaction begin still gets its placement written directly                              | src/container-host/placement.ts:153 (applyPlacements)                      |     – |     0 | low      |
| D41  | A lock change on an ancestor of the target leaves a cached structural preview stale                                        | src/container-host/wire.ts:162 (wire)                                      |     – |     0 | medium   |
| D42  | A destroyed host still delivers strategy actions through affordance dispatch                                               | src/container-host/strategy-calls.ts:169 (dispatchAffordance)              |     – |     0 | medium   |
| D43  | Raising a desktop window can move a locked window when only one coordinate is given explicitly                             | src/container-host/strategy-calls.ts:25 (holdRaisedPlacement)              |     – |     0 | medium   |
| D44  | Raising a tiled pane can turn a locked sibling into a floating pane                                                        | src/container-host/strategy-calls.ts:55 (holdRaisedPlacement)              |     – |     0 | medium   |
| D45  | Hiding an incoming drag source leaves its cached preview visible                                                           | src/container-host/wire.ts:116 (wire)                                      |     – |     0 | medium   |
| D46  | Installing a placement owner during an atomic desktop reorder lets half the operation commit                               | src/container-host/placement.ts:158 (applyPlacements)                      |     – |     0 | medium   |
| D47  | A change to a child's activity can leave a filtered layout stale                                                           | src/container-host/wire.ts:101 (wire)                                      |     – |     0 | medium   |
| D48  | An already detached host can still write desktop placement during a raise                                                  | src/container-host/strategy-calls.ts:26 (holdRaisedPlacement)              |     – |     0 | medium   |
| D49  | A strategy change at transaction begin can commit a seam patch from the outgoing strategy                                  | src/container-host/placement.ts:147 (applyPlacements)                      |     – |     0 | medium   |
| D50  | Landing can put a pane on a page the host does not show                                                                    | src/container-host/strategy-calls.ts:304 (land)                            |     – |     0 | medium   |
| D51  | A desktop focus raise writes placement directly and bypasses the controlled placement owner                                | src/container-host/strategy-calls.ts:101 (holdRaisedPlacement)             |     – |     0 | medium   |
| D52  | Changing the drag source group leaves obsolete auto-unsplit geometry cached in the preview                                 | src/container-host/wire.ts:144 (wire)                                      |     – |     0 | medium   |
| D53  | A desktop depth reorder can move a locked window without applying its required position hold                               | src/container-host/placement.ts:157 (applyPlacements)                      |     – |     0 | medium   |
| D54  | Landing a child seeds strategy state with panes this host excludes from layout                                             | src/container-host/strategy-calls.ts:303 (land)                            |     – |     0 | medium   |
| D55  | A combined placement-and-state affordance commits its placement but discards its state update                              | src/container-host/strategy-calls.ts:255 (dispatchAffordance)              |     – |     0 | medium   |
| D56  | Adding a container capability to a child can leave a filtered host's child set stale                                       | src/container-host/wire.ts:113 (wire)                                      |     – |     0 | medium   |
| D57  | Focus-dependent child filters do not refresh on focus changes                                                              | src/container-host/wire.ts:141 (wire)                                      |     – |     0 | medium   |
| D58  | An old gesture can write state into a replacement strategy installation                                                    | src/container-host/strategy-calls.ts:248 (dispatchAffordance)              |     – |     0 | medium   |
| D59  | A changed natural width for a promoted sibling leaves the drop preview stale                                               | src/container-host/wire.ts:30 (wire)                                       |     – |     0 | medium   |
| D60  | A landing hook can install its state on the strategy that replaced it                                                      | src/container-host/strategy-calls.ts:325 (land)                            |     – |     0 | medium   |
| D61  | A config change made at transaction begin lets a seam resize computed on the old axis commit                               | src/container-host/strategy-calls.ts:248 (dispatchAffordance)              |     – |     0 | medium   |
| D62  | A resize proposal can write placement to a replacement pane that reuses the same ID                                        | src/container-host/placement.ts:159 (applyPlacements)                      |     – |     0 | medium   |
| D63  | A seam resize still commits after a placement observer installs a lock during the apply                                    | src/container-host/placement.ts:165 (applyPlacements)                      |     – |     0 | medium   |
| D64  | Under throttling, live affordance checks read the published collapse state instead of the live one                         | src/container-host/strategy-calls.ts:126 (liveAffordance)                  |     – |     0 | medium   |
| D65  | Affordance dispatch can deliver a click event to a live drag affordance that shares the same ID                            | src/container-host/strategy-calls.ts:231 (dispatchAffordance)              |     – |     0 | medium   |
| D66  | Controlled placement handles an ordinary JSON placement key wrongly, though uncontrolled placement keeps it                | src/container-host/placement.ts:45 (patchedPlacement)                      |     – |     0 | low      |
| D67  | Locking a nested source group leaves an ancestor's cached prune preview stale                                              | src/container-host/wire.ts:187 (wire)                                      |     – |     0 | medium   |
| D68  | After the strategy changes, raise preservation still writes desktop positions                                              | src/container-host/strategy-calls.ts:96 (holdRaisedPlacement)              |     – |     0 | medium   |
| D69  | A non-rendered floating handle still accepts reducer events                                                                | src/container-host.ts:709 (dispatchAffordance)                             |     – |     0 | medium   |
| D70  | The dispatch layout omits the pointer that generated its visible affordances                                               | src/container-host.ts:699 (dispatchAffordance)                             |     – |     0 | medium   |
| D71  | A synchronous arrival can run the strategy that the destination just replaced                                              | src/container-host.ts:776 (#land)                                          |     – |     0 | medium   |
| D72  | Controlled placement lets synchronous store observers see transient edits                                                  | src/container-host.ts:732 (dispatchAffordance)                             |     – |     0 | medium   |
| D73  | Switching strategy can skip validating the config the new strategy inherits                                                | src/container-host.ts:842 (#checkConfig)                                   |     – |     0 | low      |
| D74  | In a batch move, the page numbers of arriving nodes change where the batch lands                                           | src/container-host.ts:784 (#land)                                          |     – |     0 | medium   |
| D75  | A reserved placement key that fails later leaves an affordance only partly applied                                         | src/container-host.ts:692 (#applyPlacements)                               |     8 |     1 | medium   |
| D76  | A command can write the old strategy's state into the strategy that replaced it                                            | src/container-host.ts:807 (command)                                        |     – |     0 | medium   |
| D77  | Strategy state that is null gets replaced with the initial state on every read                                             | src/container-host.ts:855 (#currentState)                                  |     – |     0 | medium   |
| D78  | Destroying a host leaves its cached pointer, scroll and natural measurements visible in the layout                         | src/container-host.ts:860 (destroy)                                        |     – |     0 | low      |
| D79  | A leaf newly promoted to a container can return the cached layout from its old leaf shape                                  | src/container-host.ts:281 (#wire)                                          |     – |     0 | low      |
| D80  | A seam can restore placement into a pane that has since moved to another container                                         | src/container-host.ts:679 (writePlacement)                                 |     – |     0 | medium   |
| D81  | A seam gesture commits sizes computed for the old viewport when the viewport changes at transaction begin                  | src/container-host/placement.ts:161 (applyPlacements)                      |     1 |     1 | low      |
| D82  | A custom gesture can resize children of an arrange-locked container                                                        | src/container-host/placement.ts:76 (writePlacement)                        |     1 |     1 | medium   |
| D83  | Raising minimized desktop windows can swap their positions                                                                 | src/container-host/strategy-calls.ts:64 (holdRaisedPlacement)              |     1 |     3 | medium   |
| D84  | Content-sized panes lose their natural-size measurement after an in-place undo                                             | src/container-host/wire.ts:122 (wire)                                      |     1 |     1 | medium   |
| D85  | A drop preview keeps old geometry for the pane it would promote                                                            | src/container-host/wire.ts:137 (wire)                                      |     1 |     5 | medium   |
| D86  | A layout filter can stay stale after a child changes its pinning policy                                                    | src/container-host/wire.ts:107 (wire)                                      |     1 |     2 | low      |
| D87  | A neighbor resize can apply half its proposal after a pane moves away                                                      | src/container-host/placement.ts:215 (applyPlacements)                      |     1 |     2 | medium   |
| D88  | Removing a placement owner at transaction begin drops that pane's resize                                                   | src/container-host/placement.ts:226 (applyPlacements)                      |     1 |     1 | low      |
| D89  | Commands and arrival hooks combine live children with stale collapse extents                                               | src/container-host/state.ts:124 (visibleItems)                             |     1 |     4 | medium   |
| D90  | A combined placement-and-state affordance can overwrite newer strategy state written by a placement listener               | src/container-host/strategy-calls.ts:290 (dispatchAffordance)              |     1 |     2 | medium   |
| D91  | Warp can veto a seam drag that preserves a locked sibling's size                                                           | src/container-host/placement.ts:140 (applyPlacements)                      |     2 |     3 | medium   |
| D92  | A depth click can reorder desktop windows without applying the cascade position holds                                      | src/container-host/placement.ts:173 (applyPlacements)                      |     3 |     2 | medium   |
| D93  | A host whose filter reads a child container's order stays stale when that child's own children change                      | src/container-host/wire.ts:162 (wire)                                      |     3 |     2 | medium   |
| D94  | The documented sticky placement formula drifts under zoom and omits trailing-edge sticking                                 | src/container-host/types.ts:40 (ContainerLayout.sticky)                    |     3 |     2 | medium   |
| D95  | Raising an uncontrolled desktop window can move a controlled peer into its slot                                            | src/container-host/strategy-calls.ts:117 (holdRaisedPlacement)             |     4 |     2 | medium   |
| D96  | Multiple hosts apply one structural departure to the same strategy state repeatedly                                        | src/container-host/wire.ts:179 (wire)                                      |     4 |     1 | low      |
| D97  | A desktop drag can move a window after a transaction listener locks it                                                     | src/container-host/placement.ts:161 (applyPlacements)                      |     4 |     1 | medium   |
| D98  | A controlled desktop window cannot be dragged when a locked neighbor needs a cascade hold                                  | src/container-host/placement.ts:189 (applyPlacements)                      |     5 |     3 | medium   |
| D99  | A control installed by the depth reorder observer receives a placement after the store already changed it                  | src/container-host/placement.ts:173 (applyPlacements)                      |     5 |     2 | medium   |
| D100 | Multiple attached hosts apply a strategy's arrival hook more than once per move                                            | src/container-host/wire.ts:193 (wire)                                      |     5 |     1 | medium   |
| D101 | Prospective cell lookup builds the incoming item with two different store views                                            | src/container-host/state.ts:173 (incomingLayoutItem)                       |     5 |     1 | low      |
| D102 | A neighbor resize writes the old pair after a transaction observer changes child order                                     | src/container-host/strategy-calls.ts:239 (dispatchAffordance)              |     5 |     1 | medium   |
| D103 | Two views can reassign a newly landed pane to different pages                                                              | src/container-host/strategy-calls.ts:337 (land)                            |     5 |     1 | medium   |
| D104 | A proposal combining pane sizes and strategy state can leave half the gesture applied                                      | src/container-host/placement.ts:172 (applyPlacements)                      |     6 |     1 | medium   |
| D105 | Resizing two uncontrolled panes can resize a third pane that is both controlled and locked                                 | src/container-host/placement.ts:149 (applyPlacements)                      |     6 |     1 | medium   |
| D106 | Split previews ignore the panes' size hints                                                                                | src/container-host.ts:933 (#applySplitPreview)                             |     – |     0 | medium   |
| D107 | The split preview can use a different axis than the group it commits                                                       | src/container-host.ts:933 (#applySplitPreview)                             |     – |     0 | low      |
| D108 | The preview benchmark measures the grid's ordinary layout branch instead of the drop preview                               | src/container-host/preview.bench.ts:79 (a drop preview on a 200-item grid) |     7 |     2 | medium   |
| D109 | A wrapped strip can reveal a pane it has no capacity to draw                                                               | src/container-host/strategy-calls.ts:192 (liveAffordance)                  |     7 |     5 | medium   |
| D110 | A removed pane's cleanup erases the placement owner registered for its replacement pane                                    | src/container-host/wire.ts:229 (wire)                                      |     7 |     5 | medium   |
| D111 | Moving a locked grandchild between assigned pages leaves the outer seam stale                                              | src/container-host/wire.ts:157 (wire)                                      |     7 |     1 | medium   |
| D112 | A live strategy hook can be handed published descendant locks instead of the live ones                                     | src/container-host/state.ts:152 (visibleItems)                             |     7 |     2 | medium   |
| D113 | Deferred seam restoration can overwrite a controlled pane's newer placement fields                                         | src/container-host/placement.ts:93 (writePlacement)                        |     7 |     4 | medium   |
| D114 | The preview benchmark command in the file header selects the wrong Vitest collection                                       | src/container-host/preview.bench.ts:8 (file header)                        |     8 |     2 | low      |
| D115 | An exception thrown by a placement owner leaves the other half of a neighbor resize committed                              | src/container-host/placement.ts:204 (applyPlacements)                      |     8 |     4 | medium   |
| D116 | A deferred placement notice can be delivered to a replacement pane instead of the pane it was meant for                    | src/container-host/placement.ts:94 (writePlacement)                        |     8 |     1 | low      |
| D117 | An inner container's activity filter leaves an outer strip's resize bounds stale when activity changes                     | src/container-host/wire.ts:169 (wire)                                      |     8 |     3 | medium   |
| D118 | Registering an inner child leaves the outer host's child filter stale until notification                                   | src/container-host/wire.ts:153 (wire)                                      |     8 |     1 | low      |
| D119 | Store writes made by affordance hooks stay committed when the gesture fails                                                | src/container-host/strategy-calls.ts:324 (dispatchAffordance)              |     9 |     1 | medium   |
| D120 | An outer strip keeps stale resize limits after the locked nested pane is removed                                           | src/container-host/wire.ts:147 (wire)                                      |     9 |     1 | medium   |
| D121 | A cached drop trial keeps landing decisions made under an older drag context                                               | src/container-host/strategy-calls.ts:416 (land)                            |     9 |     1 | low      |
| D122 | A failed transaction can suppress the next host layout notification                                                        | src/container-host/wire.ts:237 (wire)                                      |    10 |     1 | medium   |
| D123 | A strategy's config write discards the same gesture's placement and reducer results                                        | src/container-host/strategy-calls.ts:336 (dispatchAffordance)              |    10 |     1 | medium   |
| D124 | The permission callback can replace the strategy before the old handle writes                                              | src/container-host/strategy-calls.ts:317 (dispatchAffordance)              |    10 |     1 | low      |
| D125 | A throttled source loses its measurement while it still draws the moved pane                                               | src/container-host/wire.ts:193 (wire)                                      |    10 |     1 | medium   |
