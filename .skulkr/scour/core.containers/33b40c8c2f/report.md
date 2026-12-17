# core.containers: saturation

Repeated blind reviews of the area `core.containers` (6 files, 1380 lines) at the frozen commit
`33b40c8c2f`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D69 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report core.containers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       18 |  18 |       18 |  18 |   0 |          – |      – |        – | $0.39 |    $0.02 |     2.1 |
|   2 | codex  |       16 |   6 |       24 |  14 |  10 |       28.9 |    4.9 |    17.0% | $0.46 |    $0.04 |     2.3 |
|   3 | codex  |       24 |   4 |       28 |   7 |  12 |       29.4 |    1.4 |     4.4% | $0.51 |    $0.05 |     2.4 |
|   4 | codex  |       12 |   9 |       37 |  16 |  12 |       45.0 |    8.0 |    15.2% | $0.43 |    $0.05 |     2.6 |
|   5 | codex  |       14 |   6 |       43 |  15 |  19 |       47.7 |    4.7 |    10.9% | $0.45 |    $0.05 |     2.8 |
|   6 | codex  |        3 |   3 |       46 |  18 |  19 |       53.1 |    7.1 |    14.5% | $0.25 |    $0.05 |     1.2 |
|   7 | codex  |        3 |   0 |       46 |  16 |  21 |       51.2 |    5.2 |    12.5% | $0.26 |    $0.06 |     1.1 |
|   8 | codex  |        3 |   2 |       48 |  18 |  20 |       55.1 |    7.1 |    14.9% | $0.34 |    $0.06 |     1.7 |
|   9 | codex  |        4 |   2 |       50 |  20 |  20 |       58.9 |    8.9 |    16.8% | $0.31 |    $0.07 |     1.3 |
|  10 | codex  |        3 |   2 |       52 |  21 |  21 |       61.5 |    9.5 |    17.5% | $0.42 |    $0.07 |     1.7 |
|  11 | codex  |        3 |   1 |       53 |  22 |  20 |       64.0 |   11.0 |    18.4% | $0.32 |    $0.08 |     1.5 |
|  12 | codex  |        3 |   2 |       55 |  24 |  20 |       68.2 |   13.2 |    20.0% | $0.33 |    $0.08 |     1.9 |
|  13 | codex  |        3 |   1 |       56 |  24 |  21 |       68.7 |   12.7 |    19.6% | $0.34 |    $0.09 |     1.9 |
|  14 | codex  |        5 |   1 |       57 |  23 |  22 |       68.2 |   11.2 |    17.9% | $0.36 |    $0.09 |     2.1 |
|  15 | codex  |        7 |   3 |       60 |  25 |  21 |       73.9 |   13.9 |    18.8% | $0.43 |    $0.09 |     2.2 |
|  16 | codex  |        4 |   0 |       60 |  25 |  21 |       74.0 |   14.0 |    18.3% | $0.33 |    $0.10 |     2.0 |
|  17 | codex  |        3 |   1 |       61 |  26 |  20 |       76.9 |   15.9 |    18.8% | $0.47 |    $0.10 |     2.2 |
|  18 | codex  |        3 |   1 |       62 |  27 |  20 |       79.2 |   17.2 |    19.3% | $0.39 |    $0.11 |     2.0 |
|  19 | codex  |        4 |   3 |       65 |  30 |  20 |       86.3 |   21.3 |    21.0% | $0.41 |    $0.11 |     2.1 |
|  20 | codex  |        4 |   1 |       66 |  29 |  22 |       84.2 |   18.2 |    19.6% | $0.46 |    $0.12 |     2.1 |
|  21 | codex  |        4 |   0 |       66 |  28 |  21 |       83.8 |   17.8 |    18.5% | $0.33 |    $0.12 |     1.4 |
|  22 | codex  |        4 |   1 |       67 |  29 |  20 |       87.1 |   20.1 |    18.8% | $0.41 |    $0.13 |     2.3 |
|  23 | codex  |        3 |   0 |       67 |  28 |  21 |       84.9 |   17.9 |    17.7% | $0.36 |    $0.13 |     1.7 |
|  24 | codex  |        3 |   0 |       67 |  28 |  21 |       84.9 |   17.9 |    17.4% | $0.40 |    $0.14 |     1.8 |
|  25 | codex  |        4 |   3 |       70 |  31 |  21 |       92.0 |   22.0 |    18.9% | $0.36 |    $0.14 |     1.6 |
|  26 | codex  |        5 |   2 |       72 |  31 |  23 |       92.1 |   20.1 |    18.3% | $0.41 |    $0.14 |     2.1 |
|  27 | codex  |        4 |   1 |       73 |  31 |  23 |       93.1 |   20.1 |    17.9% | $0.37 |    $0.14 |     1.6 |
|  28 | codex  |        3 |   1 |       74 |  31 |  24 |       93.3 |   19.3 |    17.6% | $0.41 |    $0.14 |     2.3 |
|  29 | codex  |        5 |   0 |       74 |  29 |  25 |       90.2 |   16.2 |    15.9% | $0.48 |    $0.15 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |        8.1 |    0.1 |     1.6% |       – |
| all sources | Chao2     |        29 |       74 |       29.0 |   16.2 |    15.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                            | where                                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A registered child that has never been shown prevents its container from collapsing                                                               | src/collapse.ts:48 (isEmptyContainer)                                              |     1 |     3 | medium   |
| D2  | A close request can be emitted twice for a pane hidden by the first request                                                                       | src/close.ts:15 (requestClose)                                                     |     1 |     1 | medium   |
| D3  | createNode silently accepts and discards placement on a root                                                                                      | src/constructors.ts:32 (CreateNodeInput)                                           |     1 |     3 | low      |
| D4  | A resize of a pinned controlled pane throws after writing the proposed size                                                                       | src/container-host.ts:654 (#divertControlled)                                      |     1 |     4 | high     |
| D5  | Throttling lets controlled resize writes escape without a callback                                                                                | src/container-host.ts:649 (#divertControlled)                                      |     1 |     2 | medium   |
| D6  | The controlled placement callback can run before sibling proposals have been restored                                                             | src/container-host.ts:656 (#divertControlled)                                      |     1 |     2 | medium   |
| D7  | React can leave a discarded host subscribed to the store                                                                                          | src/container-host.ts:196 (constructor)                                            |     1 |     3 | medium   |
| D8  | Host destruction leaves pointer listeners installed                                                                                               | src/container-host.ts:561 (observePointer)                                         |     1 |     4 | medium   |
| D9  | Pointer-sensitive layouts use screen pixels at non-identity zoom                                                                                  | src/container-host.ts:557 (observePointer)                                         |     1 |     3 | medium   |
| D10 | The core host reads DOM geometry and owns browser observers and listeners                                                                         | src/container-host.ts:327 (observe)                                                |     1 |     5 | medium   |
| D11 | Layout initializes strategy state with less item data than dispatch does                                                                          | src/container-host.ts:920 (#compute)                                               |     1 |     3 | medium   |
| D12 | A non-rendered floating handle still accepts reducer events                                                                                       | src/container-host.ts:709 (dispatchAffordance)                                     |     1 |     2 | medium   |
| D13 | The dispatch layout omits the pointer that generated its visible affordances                                                                      | src/container-host.ts:699 (dispatchAffordance)                                     |     1 |     3 | medium   |
| D14 | Removing and recreating an imperatively measured child reuses its old size                                                                        | src/container-host.ts:365 (#writeNatural)                                          |     1 |     2 | medium   |
| D15 | An old natural-size teardown can clear a replacement observation                                                                                  | src/container-host.ts:396 (observeNatural)                                         |     1 |     2 | medium   |
| D16 | A synchronous arrival can run the strategy that the destination just replaced                                                                     | src/container-host.ts:776 (#land)                                                  |     1 |     1 | medium   |
| D17 | A guarded collapse lookup suppresses policy answers for unrelated containers                                                                      | src/collapse.ts:68 (resolveCollapse)                                               |     1 |     2 | low      |
| D18 | Scroll disappears from a layout snapshot when no strategy is registered                                                                           | src/container-host.ts:912 (#compute)                                               |     1 |     2 | low      |
| D19 | A split preview ignores updated split options while the pointer stays at the same position                                                        | src/container-host.ts:481 (setPreview)                                             |     2 |     2 | medium   |
| D20 | A menu close request can target a node that has already been removed                                                                              | src/close.ts:15 (requestClose)                                                     |     2 |     2 | medium   |
| D21 | After a strategy switch, the old cached layout can be returned in the same tick                                                                   | src/container-host.ts:214 (#wire)                                                  |     2 |     2 | medium   |
| D22 | Removing a scroll binding leaves its old offset in the layout                                                                                     | src/container-host.ts:432 (observeScroll)                                          |     2 |     1 | medium   |
| D23 | Controlled placement lets synchronous store observers see transient edits                                                                         | src/container-host.ts:732 (dispatchAffordance)                                     |     2 |     2 | medium   |
| D24 | A failed split preview can make the dragged child disappear from the layout                                                                       | src/container-host.ts:970 (#compute)                                               |     2 |     2 | medium   |
| D25 | Destroying a host keeps its controlled placement callbacks alive                                                                                  | src/container-host.ts:807 (destroy)                                                |     3 |     1 | medium   |
| D26 | Switching strategy can skip validating the config the new strategy inherits                                                                       | src/container-host.ts:842 (#checkConfig)                                           |     3 |     1 | low      |
| D27 | createNode accepts pins that already contradict the parent's child order                                                                          | src/constructors.ts:58 (createNode)                                                |     3 |     1 | medium   |
| D28 | In a batch move, the page numbers of arriving nodes change where the batch lands                                                                  | src/container-host.ts:784 (#land)                                                  |     3 |     1 | medium   |
| D29 | An empty pane collapses while its last child is still in the published layout                                                                     | src/collapse.ts:48 (isEmptyContainer)                                              |     4 |     1 | medium   |
| D30 | Empty panes can stay collapsed when drop acceptance changes during a drag                                                                         | src/container-host.ts:562 (setDrag)                                                |     4 |     2 | medium   |
| D31 | A reserved placement key that fails later leaves an affordance only partly applied                                                                | src/container-host.ts:692 (#applyPlacements)                                       |     4 |     2 | medium   |
| D32 | Preview updates throw away changes to the incoming pane's layout data                                                                             | src/container-host.ts:535 (setPreview)                                             |     4 |     2 | medium   |
| D33 | The grid fast-preview path loses the explicit reorder flag                                                                                        | src/container-host.ts:987 (#compute)                                               |     4 |     2 | low      |
| D34 | Moving a mounted pane away and back can permanently lose its content measurement                                                                  | src/container-host.ts:317 (#wire)                                                  |     4 |     1 | medium   |
| D35 | A command can write the old strategy's state into the strategy that replaced it                                                                   | src/container-host.ts:807 (command)                                                |     4 |     2 | medium   |
| D36 | Strategy state that is null gets replaced with the initial state on every read                                                                    | src/container-host.ts:855 (#currentState)                                          |     4 |     2 | medium   |
| D37 | Split previews that succeed can be reported as ordinary layouts                                                                                   | src/container-host.ts:1027 (#compute)                                              |     4 |     2 | medium   |
| D38 | Destroying a host leaves its cached pointer, scroll and natural measurements visible in the layout                                                | src/container-host.ts:860 (destroy)                                                |     5 |     1 | low      |
| D39 | Split previews ignore the panes' size hints                                                                                                       | src/container-host.ts:933 (#applySplitPreview)                                     |     5 |     1 | medium   |
| D40 | The split preview can use a different axis than the group it commits                                                                              | src/container-host.ts:933 (#applySplitPreview)                                     |     5 |     1 | low      |
| D41 | A leaf newly promoted to a container can return the cached layout from its old leaf shape                                                         | src/container-host.ts:281 (#wire)                                                  |     5 |     1 | low      |
| D42 | The constructor input advertises automatic pruning for roots, which can never be pruned                                                           | src/constructors.ts:25 (CreateNodeInput)                                           |     5 |     1 | low      |
| D43 | A seam can restore placement into a pane that has since moved to another container                                                                | src/container-host.ts:679 (writePlacement)                                         |     5 |     1 | medium   |
| D44 | A published empty pane expands again before the layout that removes it is published                                                               | src/collapse.ts:99 (resolveCollapseFor)                                            |     6 |     2 | medium   |
| D45 | The container config type rejects the value that turns off inherited reordering                                                                   | src/container-config.ts:94 (ContainerConfigKeys)                                   |     6 |     1 | low      |
| D46 | Strict cell fit can be configured without enabling cell drops                                                                                     | src/container-config.ts:40 (DropConfig)                                            |     6 |    20 | medium   |
| D47 | A zero collapse answer disables drops on the target even when its parent lays it out at full size                                                 | src/collapse.ts:92 (resolveCollapseFor)                                            |     8 |     1 | medium   |
| D48 | Collapse drag acceptance rejects a grid drop that the grid's cell policy would allow                                                              | src/collapse.ts:145 (collapse)                                                     |     8 |     1 | medium   |
| D49 | A close request can reach an unregister listener even when a descendant blocks the close cascade                                                  | src/close.ts:24 (requestClose)                                                     |     9 |     1 | medium   |
| D50 | Formatting a policy exception can throw instead of leaving the container open                                                                     | src/collapse.ts:114 (resolveCollapseFor)                                           |     9 |     3 | low      |
| D51 | The CreateNodeInput documentation says a node's capabilities cannot change after creation, which is wrong                                         | src/constructors.ts:9 (CreateNodeInput)                                            |    10 |     1 | low      |
| D52 | The CreateNodeInput type accepts a placement with a pin index, but a node created with one cannot be registered                                   | src/constructors.ts:37 (CreateNodeInput)                                           |    10 |     1 | low      |
| D53 | Live collapse checks combine the current child list with stale policy inputs, so the collapse answer mixes two generations of state               | src/collapse.ts:89 (resolveLiveCollapse), src/collapse.ts:112 (resolveCollapseFor) |    11 |     1 | medium   |
| D54 | The projected survivor after an unsplit keeps placement keys that the committed unsplit clears, so the projection and the committed result differ | src/drop-departure.ts:33 (projectDeparture)                                        |    12 |     5 | medium   |
| D55 | Departure projection ignores automatic coalescence locks while locks are suspended                                                                | src/drop-departure.ts:15 (projectDeparture)                                        |    12 |     4 | low      |
| D56 | A drop can dissolve its destination container and rewrite a controlled ancestor                                                                   | src/drop-departure.ts:8 (projectDeparture)                                         |    13 |     5 | medium   |
| D57 | A collapse policy still sees a departing visible child when it reads through the projected reader                                                 | src/collapse.ts:120 (resolveCollapseFor)                                           |    14 |     4 | medium   |
| D58 | Hover projection scans unrelated source siblings on every canAccept check, so the hot path costs more than O(items.length)                        | src/drop-departure.ts:18 (projectDeparture)                                        |    15 |     1 | medium   |
| D59 | The ChildSort contract leaves out the exception for pinned children, so a custom sort that follows the contract misorders pinned children         | src/child-sort.ts:10 (ChildSort)                                                   |    15 |     1 | low      |
| D60 | Strict cell fit accepts a span that gets clipped to the whole destination grid instead of rejecting it                                            | src/container-config.ts:43 (DropConfig.fit)                                        |    15 |     1 | medium   |
| D61 | Strict cell fit lets an index drop land on a cell that doesn't fit within the same grid                                                           | src/container-config.ts:42 (DropConfig.fit)                                        |    17 |     1 | medium   |
| D62 | When an unsplit promotes a hidden survivor, its new parent can be left empty while drop admission still treats that parent as open                | src/drop-departure.ts:46 (projectDeparture)                                        |    18 |     1 | medium   |
| D63 | A collapse policy evaluating a pane for a new parent still sees the pane's old parent                                                             | src/collapse.ts:127 (resolveCollapseFor)                                           |    19 |     5 | medium   |
| D64 | Each collapse policy reads the parent's config again, which makes drop admission quadratic                                                        | src/collapse.ts:144 (resolveCollapseFor)                                           |    19 |     4 | medium   |
| D65 | During admission, an incumbent child's collapse policy cannot see the arriving sibling                                                            | src/collapse.ts:150 (resolveCollapseFor)                                           |    19 |     2 | medium   |
| D66 | The collapse projection keeps records of panes that were pruned or dissolved readable, so collapse policies can still see them                    | src/collapse.ts:109 (resolveCollapseFor)                                           |    20 |     4 | medium   |
| D67 | Drop admission's emptiness check walks hidden descendants that can never reach canAccept, which adds work to the drag hot path                    | src/collapse.ts:67 (emptyContainer)                                                |    22 |     1 | medium   |
| D68 | A collapse policy evaluating an arriving pane still sees the grid cell placement the pane held in its old parent                                  | src/collapse.ts:134 (liveCollapseProjection)                                       |    25 |     2 | medium   |
| D69 | A floating pane promoted by a departure is measured with the preferred size it had before promotion                                               | src/drop-departure.ts:74 (projectPromotion)                                        |    25 |     5 | medium   |
| D70 | During a split preview the collapse policy is given two different parent strategies                                                               | src/collapse.ts:212 (resolveCollapseFor)                                           |    25 |     2 | medium   |
| D71 | Under a strict split, a collapse policy cannot see the future parent (the split group) the pane would land in                                     | src/collapse.ts:209 (resolveCollapseFor)                                           |    26 |     3 | medium   |
| D72 | A collapse policy can read removed slots in the projection before pins are settled                                                                | src/collapse.ts:186 (projectCollapseNodes)                                         |    26 |     2 | medium   |
| D73 | Collapse projection drops panes arriving into a container that the same drop promotes, so the policy never sees those arrivals                    | src/collapse.ts:177 (projectCollapseNodes)                                         |    27 |     2 | medium   |
| D74 | During an auto-unsplit projection, collapse policies still see a removed tab as the stack's active child                                          | src/collapse.ts:186 (projectCollapseNodes)                                         |    28 |     1 | medium   |
