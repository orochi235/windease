# container-host: saturation

Repeated blind reviews of the area `container-host` (10 files, 1300 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.2%). The next defect should cost about $0.26. `skulkr scour report container-host` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       15 |  14 |       15 |  15 |   0 |          – |      – |        – | $0.49 |    $0.03 |     2.2 |
|   2 | codex  |       18 |   5 |       20 |   7 |  13 |       20.9 |    0.9 |     4.5% | $0.59 |    $0.05 |     3.2 |
|   3 | codex  |       16 |   3 |       23 |   7 |   6 |       25.7 |    2.7 |     7.7% | $0.51 |    $0.07 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       44 |       47.8 |    3.8 |     8.2% |       – |
| all sources | Chao2     |         6 |       44 |        3.0 |    3.8 |     8.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                     | where                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | A resize of a pinned controlled pane throws after writing the proposed size                                                | src/container-host.ts:654 (#divertControlled)                 |     – |     0 | high     |
| D2  | Throttling lets controlled resize writes escape without a callback                                                         | src/container-host.ts:649 (#divertControlled)                 |     – |     0 | medium   |
| D3  | The controlled placement callback can run before sibling proposals have been restored                                      | src/container-host.ts:656 (#divertControlled)                 |     – |     0 | medium   |
| D4  | React can leave a discarded host subscribed to the store                                                                   | src/container-host.ts:196 (constructor)                       |     – |     0 | medium   |
| D5  | Host destruction leaves pointer listeners installed                                                                        | src/container-host.ts:561 (observePointer)                    |     1 |     3 | medium   |
| D6  | Pointer-sensitive layouts use screen pixels at non-identity zoom                                                           | src/container-host.ts:557 (observePointer)                    |     – |     0 | medium   |
| D7  | The core host reads DOM geometry and owns browser observers and listeners                                                  | src/container-host.ts:327 (observe)                           |     – |     0 | medium   |
| D8  | Layout initializes strategy state with less item data than dispatch does                                                   | src/container-host.ts:920 (#compute)                          |     – |     0 | medium   |
| D9  | A non-rendered floating handle still accepts reducer events                                                                | src/container-host.ts:709 (dispatchAffordance)                |     – |     0 | medium   |
| D10 | The dispatch layout omits the pointer that generated its visible affordances                                               | src/container-host.ts:699 (dispatchAffordance)                |     – |     0 | medium   |
| D11 | Removing and recreating an imperatively measured child reuses its old size                                                 | src/container-host.ts:365 (#writeNatural)                     |     – |     0 | medium   |
| D12 | An old natural-size teardown can clear a replacement observation                                                           | src/container-host.ts:396 (observeNatural)                    |     – |     0 | medium   |
| D13 | A synchronous arrival can run the strategy that the destination just replaced                                              | src/container-host.ts:776 (#land)                             |     – |     0 | medium   |
| D14 | Scroll disappears from a layout snapshot when no strategy is registered                                                    | src/container-host.ts:912 (#compute)                          |     – |     0 | low      |
| D15 | A split preview ignores updated split options while the pointer stays at the same position                                 | src/container-host.ts:481 (setPreview)                        |     – |     0 | medium   |
| D16 | After a strategy switch, the old cached layout can be returned in the same tick                                            | src/container-host.ts:214 (#wire)                             |     – |     0 | medium   |
| D17 | Removing a scroll binding leaves its old offset in the layout                                                              | src/container-host.ts:432 (observeScroll)                     |     – |     0 | medium   |
| D18 | Controlled placement lets synchronous store observers see transient edits                                                  | src/container-host.ts:732 (dispatchAffordance)                |     – |     0 | medium   |
| D19 | A failed split preview can make the dragged child disappear from the layout                                                | src/container-host.ts:970 (#compute)                          |     – |     0 | medium   |
| D20 | Destroying a host keeps its controlled placement callbacks alive                                                           | src/container-host.ts:807 (destroy)                           |     – |     0 | medium   |
| D21 | Switching strategy can skip validating the config the new strategy inherits                                                | src/container-host.ts:842 (#checkConfig)                      |     – |     0 | low      |
| D22 | In a batch move, the page numbers of arriving nodes change where the batch lands                                           | src/container-host.ts:784 (#land)                             |     – |     0 | medium   |
| D23 | Updating an incoming preview item keeps the old cached preview geometry                                                    | src/container-host/inputs.ts:60 (setPreview)                  |     1 |     3 | medium   |
| D24 | The fast preview path drops the caller's reorder flag                                                                      | src/container-host/compute.ts:139 (compute)                   |     1 |     2 | medium   |
| D25 | A successful split preview can be published as an ordinary layout                                                          | src/container-host/compute.ts:179 (compute)                   |     1 |     3 | medium   |
| D26 | A reserved pin proposal can leave the preceding pane resized                                                               | src/container-host/placement.ts:108 (applyPlacements)         |     1 |     3 | medium   |
| D27 | An external preview stays stale when its source node's hints change                                                        | src/container-host/wire.ts:74 (wire)                          |     1 |     3 | medium   |
| D28 | The arrival hook does not get the inputs it needs to classify the arriving child                                           | src/container-host/strategy-calls.ts:99 (land)                |     1 |     1 | medium   |
| D29 | A detached host keeps returning stale snapshots after its inputs change                                                    | src/container-host/state.ts:88 (invalidate)                   |     1 |     2 | medium   |
| D30 | Placement writes for a controlled child skip validation                                                                    | src/container-host/placement.ts:58 (writePlacement)           |     1 |     2 | medium   |
| D31 | A rejected resize proposal still commits the affordance's state                                                            | src/container-host/strategy-calls.ts:64 (dispatchAffordance)  |     1 |     3 | medium   |
| D32 | A flow container still answers strategy cell queries and accepts strategy gestures                                         | src/container-host/strategy-calls.ts:13 (cellAt)              |     1 |     3 | medium   |
| D33 | During a pending strategy swap, the outgoing strategy can still write state                                                | src/container-host/strategy-calls.ts:73 (command)             |     1 |     3 | medium   |
| D34 | Split previews throw away content measurements from the same container                                                     | src/container-host/compute.ts:83 (applySplitPreview)          |     1 |     1 | medium   |
| D35 | A persisted null state is replaced by the strategy's initial state                                                         | src/container-host/state.ts:113 (currentState)                |     1 |     3 | medium   |
| D36 | Hosts share the empty layout's mutable result collections                                                                  | src/container-host/compute.ts:27 (EMPTY)                      |     1 |     3 | low      |
| D37 | Teardown returned for an older placement-control registration removes a newer registration for the same child              | src/container-host/placement.ts:46 (registerPlacementControl) |     2 |     2 | medium   |
| D38 | Cell hit testing reads a stale grid that layout has already replaced                                                       | src/container-host/strategy-calls.ts:18 (cellAt)              |     2 |     2 | medium   |
| D39 | First-time setup notifies layout subscribers before any snapshot has been read                                             | src/container-host/state.ts:88 (invalidate)                   |     2 |     1 | low      |
| D40 | Collapse geometry goes stale when drag acceptance changes mid-drag                                                         | src/container-host/inputs.ts:90 (setDrag)                     |     2 |     1 | medium   |
| D41 | A throttled arrival bypasses a wrapped strategy's landing hook                                                             | src/container-host/strategy-calls.ts:99 (land)                |     2 |     2 | medium   |
| D42 | Placement controls registered for a removed child stay live and intercept gestures on a replacement child with the same id | src/container-host/wire.ts:62 (wire)                          |     3 |     1 | medium   |
| D43 | Moving a content-sized pane out and back in within one update stops its natural-size measurement                           | src/container-host/wire.ts:89 (wire)                          |     3 |     1 | medium   |
| D44 | A placement owner can lock the parent during the controlled callback, and the same gesture still writes strategy state     | src/container-host/strategy-calls.ts:65 (dispatchAffordance)  |     3 |     1 | medium   |
