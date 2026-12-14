# core.store: saturation

Repeated blind reviews of the area `core.store` (1 file, 2244 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.69, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.0%). The next defect should cost about $0.39. `skulkr scour report core.store` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       19 |  19 |       19 |  19 |   0 |          – |      – |        – | $0.48 |    $0.03 |     3.2 |
|   2 | codex  |       15 |   4 |       23 |  14 |   9 |       28.4 |    5.4 |    19.1% | $0.50 |    $0.04 |     2.5 |
|   3 | codex  |       16 |   3 |       26 |   9 |  12 |       28.3 |    2.3 |     8.0% | $0.54 |    $0.06 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       26 |       28.3 |    2.3 |     8.0% |       – |
| all sources | Chao2     |         3 |       26 |        3.0 |    2.3 |     8.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                                                         | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Splitting onto a sibling pinned in the final slot throws after moving both panes                       | src/store.ts:2124 (splitInto)                                                                 |     1 |     3 | high     |
| D2  | Splitting a pane onto its auto-pruning parent can leave a partial split                                | src/store.ts:2070 (splitInto)                                                                 |     1 |     2 | high     |
| D3  | Stacking a pane onto its auto-pruning parent deletes the onto pane                                     | src/store.ts:2018 (stackNodes)                                                                |     1 |     1 | medium   |
| D4  | Stacking onto a pinned pane displaces a neighboring pinned pane                                        | src/store.ts:1996 (stackNodes)                                                                |     1 |     2 | medium   |
| D5  | Splitting or stacking a celled pane can drop the wrapper's grid cell                                   | src/store.ts:2017 (stackNodes), src/store.ts:2107 (splitInto)                                 |     1 |     2 | medium   |
| D6  | Split validation and layout can use different axes                                                     | src/store.ts:2099 (splitInto)                                                                 |     1 |     3 | medium   |
| D7  | Moving a pane can leave stale focus memory or erase another pane's memory                              | src/store.ts:863 (settle)                                                                     |     1 |     3 | medium   |
| D8  | Unregistering a node never transitions its lifecycle to destroyed                                      | src/store.ts:479 (detachAndRemove)                                                            |     1 |     2 | medium   |
| D9  | Repeating a lifecycle request throws despite the documented no-op behavior                             | src/store.ts:1594 (showNode), src/store.ts:1616 (hideNode)                                    |     1 |     1 | medium   |
| D10 | Focus transition listeners can leave two nodes focused                                                 | src/store.ts:1810 (#focusInner)                                                               |     1 |     3 | high     |
| D11 | A grid drop at the same child-order index leaves the old cell in place                                 | src/store.ts:560 (moveNode), src/store.ts:791 (moveNodes), src/store.ts:954 (reorderInParent) |     1 |     2 | medium   |
| D12 | A batch can straddle a pin even when a contiguous run fits after it                                    | src/store.ts:782 (moveNodes)                                                                  |     1 |     1 | medium   |
| D13 | Updating an array-shaped strategy config turns it into a plain object                                  | src/store.ts:1324 (updateContainerConfig)                                                     |     1 |     2 | medium   |
| D14 | Disabling pinning clears pins through an arrange lock                                                  | src/store.ts:1505 (setAllowsPinning)                                                          |     1 |     2 | medium   |
| D15 | Registration can introduce a pin in a container that disallows pinning                                 | src/store.ts:356 (registerNode)                                                               |     1 |     2 | medium   |
| D16 | A turn chained from its final angle update is canceled                                                 | src/store.ts:1210 (tick)                                                                      |     1 |     2 | medium   |
| D17 | StoreEvents describes synchronous truth transitions as published events                                | src/store.ts:44 (StoreEvents)                                                                 |     1 |     3 | low      |
| D18 | The unsplit API comment denies the automatic collapse the store performs                               | src/store.ts:1923 (unsplit)                                                                   |     1 |     2 | low      |
| D19 | Layout sees live child visibility while the child's publication is held                                | src/store.ts:270 (getChildren)                                                                |     1 |     1 | medium   |
| D20 | Splitting onto a pinned target can move a different pinned sibling out of its slot                     | src/store.ts:2124 (splitInto)                                                                 |     2 |     1 | medium   |
| D21 | One subscriber that throws can leave throttled changes unpublished                                     | src/store.ts:204 (Store constructor)                                                          |     2 |     1 | medium   |
| D22 | Structural moves publish a child's new membership before a dwelling parent publishes its updated order | src/store.ts:550 (moveNode)                                                                   |     2 |     2 | medium   |
| D23 | Overlapping turns are recorded as a single undo step                                                   | src/store.ts:1178 (turnTo)                                                                    |     2 |     2 | medium   |
| D24 | Removing a sibling shifts a pin even when its held slot still exists                                   | src/store.ts:1042 (clampPins)                                                                 |     3 |     1 | medium   |
| D25 | Reordering a pinned child changes its pin without emitting the pin event                               | src/store.ts:962 (reorderInParent)                                                            |     3 |     1 | medium   |
| D26 | Dropping onto an existing stack silently discards the supplied stack configuration                     | src/store.ts:1966 (stackNodes)                                                                |     3 |     1 | low      |
