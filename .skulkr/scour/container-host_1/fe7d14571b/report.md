# container-host_1: saturation

Repeated blind reviews of the area `container-host_1` (6 files, 997 lines) at the frozen commit
`fe7d14571b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D119 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report container-host_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.46 |    $0.08 |     2.2 |
|   2 | codex  |        7 |   3 |        9 |   5 |   4 |       10.6 |    1.6 |    14.8% | $0.46 |    $0.10 |     2.3 |
|   3 | codex  |        7 |   4 |       13 |   9 |   1 |       25.0 |   12.0 |    40.5% | $0.39 |    $0.10 |     1.9 |
|   4 | codex  |        6 |   1 |       14 |   8 |   2 |       26.0 |   12.0 |    26.4% | $0.41 |    $0.12 |     2.0 |
|   5 | codex  |       11 |   5 |       19 |   9 |   5 |       25.5 |    6.5 |    19.0% | $0.51 |    $0.12 |     3.1 |
|   6 | codex  |        6 |   6 |       25 |  15 |   5 |       43.8 |   18.8 |    30.8% | $0.43 |    $0.11 |     2.0 |
|   7 | codex  |        7 |   3 |       28 |  14 |   9 |       37.3 |    9.3 |    23.1% | $0.54 |    $0.11 |     2.9 |
|   8 | codex  |        9 |   3 |       31 |  14 |   9 |       40.5 |    9.5 |    20.0% | $0.52 |    $0.12 |     2.8 |
|   9 | codex  |        7 |   1 |       32 |  14 |   8 |       42.9 |   10.9 |    18.6% | $0.43 |    $0.13 |     2.5 |
|  10 | codex  |        8 |   2 |       34 |  16 |   7 |       50.5 |   16.5 |    19.7% | $0.43 |    $0.13 |     2.3 |
|  11 | codex  |        6 |   6 |       40 |  22 |   7 |       71.4 |   31.4 |    25.9% | $0.57 |    $0.13 |     3.0 |
|  12 | codex  |        5 |   2 |       42 |  21 |  10 |       62.2 |   20.2 |    22.7% | $0.51 |    $0.13 |     2.9 |
|  13 | codex  |        9 |   2 |       44 |  19 |  11 |       59.1 |   15.1 |    18.4% | $0.51 |    $0.14 |     2.7 |
|  14 | codex  |        7 |   1 |       45 |  20 |   8 |       68.2 |   23.2 |    18.7% | $0.55 |    $0.15 |     2.7 |
|  15 | codex  |        6 |   2 |       47 |  22 |   7 |       79.3 |   32.3 |    19.7% | $0.58 |    $0.16 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       25.0 |   12.0 |    16.5% |       – |
| all sources | Chao2     |        37 |      100 |       15.0 |   67.2 |    21.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                        | where                                                      | first | codex | severity |
|------|-----------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1   | A resize of a pinned controlled pane throws after writing the proposed size                                                                   | src/container-host.ts:654 (#divertControlled)              |     – |     0 | high     |
| D2   | Throttling lets controlled resize writes escape without a callback                                                                            | src/container-host.ts:649 (#divertControlled)              |     – |     0 | medium   |
| D3   | The controlled placement callback can run before sibling proposals have been restored                                                         | src/container-host.ts:656 (#divertControlled)              |     – |     0 | medium   |
| D4   | React can leave a discarded host subscribed to the store                                                                                      | src/container-host.ts:196 (constructor)                    |     – |     0 | medium   |
| D5   | Host destruction leaves pointer listeners installed                                                                                           | src/container-host.ts:561 (observePointer)                 |     – |     0 | medium   |
| D6   | Pointer-sensitive layouts use screen pixels at non-identity zoom                                                                              | src/container-host.ts:557 (observePointer)                 |     – |     0 | medium   |
| D7   | The core host reads DOM geometry and owns browser observers and listeners                                                                     | src/container-host.ts:327 (observe)                        |     – |     0 | medium   |
| D8   | Layout initializes strategy state with less item data than dispatch does                                                                      | src/container-host.ts:920 (#compute)                       |     – |     0 | medium   |
| D9   | A non-rendered floating handle still accepts reducer events                                                                                   | src/container-host.ts:709 (dispatchAffordance)             |     – |     0 | medium   |
| D10  | The dispatch layout omits the pointer that generated its visible affordances                                                                  | src/container-host.ts:699 (dispatchAffordance)             |     – |     0 | medium   |
| D11  | Removing and recreating an imperatively measured child reuses its old size                                                                    | src/container-host.ts:365 (#writeNatural)                  |     – |     0 | medium   |
| D12  | An old natural-size teardown can clear a replacement observation                                                                              | src/container-host.ts:396 (observeNatural)                 |     – |     0 | medium   |
| D13  | A synchronous arrival can run the strategy that the destination just replaced                                                                 | src/container-host.ts:776 (#land)                          |     – |     0 | medium   |
| D14  | Scroll disappears from a layout snapshot when no strategy is registered                                                                       | src/container-host.ts:912 (#compute)                       |     – |     0 | low      |
| D15  | A split preview ignores updated split options while the pointer stays at the same position                                                    | src/container-host.ts:481 (setPreview)                     |     – |     0 | medium   |
| D16  | After a strategy switch, the old cached layout can be returned in the same tick                                                               | src/container-host.ts:214 (#wire)                          |     – |     0 | medium   |
| D17  | Removing a scroll binding leaves its old offset in the layout                                                                                 | src/container-host.ts:432 (observeScroll)                  |     – |     0 | medium   |
| D18  | Controlled placement lets synchronous store observers see transient edits                                                                     | src/container-host.ts:732 (dispatchAffordance)             |     – |     0 | medium   |
| D19  | A failed split preview can make the dragged child disappear from the layout                                                                   | src/container-host.ts:970 (#compute)                       |     – |     0 | medium   |
| D20  | Destroying a host keeps its controlled placement callbacks alive                                                                              | src/container-host.ts:807 (destroy)                        |     – |     0 | medium   |
| D21  | Switching strategy can skip validating the config the new strategy inherits                                                                   | src/container-host.ts:842 (#checkConfig)                   |     – |     0 | low      |
| D22  | In a batch move, the page numbers of arriving nodes change where the batch lands                                                              | src/container-host.ts:784 (#land)                          |     – |     0 | medium   |
| D23  | Updating an incoming preview item keeps the old cached preview geometry                                                                       | src/container-host/inputs.ts:60 (setPreview)               |     – |     0 | medium   |
| D24  | The fast preview path drops the caller's reorder flag                                                                                         | src/container-host/compute.ts:139 (compute)                |     – |     0 | medium   |
| D25  | A successful split preview can be published as an ordinary layout                                                                             | src/container-host/compute.ts:179 (compute)                |     – |     0 | medium   |
| D26  | Split previews throw away content measurements from the same container                                                                        | src/container-host/compute.ts:83 (applySplitPreview)       |     – |     0 | medium   |
| D27  | Hosts share the empty layout's mutable result collections                                                                                     | src/container-host/compute.ts:27 (EMPTY)                   |     – |     0 | low      |
| D28  | Collapse geometry goes stale when drag acceptance changes mid-drag                                                                            | src/container-host/inputs.ts:90 (setDrag)                  |     – |     0 | medium   |
| D29  | A split preview mutates the strategy's placement map in place                                                                                 | src/container-host/compute.ts:92 (applySplitPreview)       |     – |     0 | medium   |
| D30  | Destroy skips DOM bindings that were installed while the host was detached, so they stay live                                                 | src/container-host/host.ts:269 (destroy)                   |     – |     0 | medium   |
| D31  | A split preview throws away the explicit incoming item the caller supplied                                                                    | src/container-host/compute.ts:80 (applySplitPreview)       |     – |     0 | low      |
| D32  | Destroy clears natural sizes but does not invalidate the cached layout computed from them                                                     | src/container-host/host.ts:273 (destroy)                   |     – |     0 | low      |
| D33  | A throttled strategy swap can lay out the new strategy before the swap is published                                                           | src/container-host/compute.ts:111 (compute)                |     – |     0 | medium   |
| D34  | Split previews size the outer slot from the old pane's size hints                                                                             | src/container-host/compute.ts:173 (compute)                |     – |     0 | medium   |
| D35  | A split preview separates the two halves of a scrolled sticky pane                                                                            | src/container-host/compute.ts:190 (compute)                |     – |     0 | medium   |
| D36  | Reusing the same viewport measurement object can leave placement geometry stale                                                               | src/container-host/inputs.ts:37 (setViewport)              |     – |     0 | low      |
| D37  | Empty panes can stay collapsed when drop acceptance changes during a drag                                                                     | src/container-host.ts:562 (setDrag)                        |     – |     0 | medium   |
| D38  | A reserved placement key that fails later leaves an affordance only partly applied                                                            | src/container-host.ts:692 (#applyPlacements)               |     – |     0 | medium   |
| D39  | Preview updates throw away changes to the incoming pane's layout data                                                                         | src/container-host.ts:535 (setPreview)                     |     – |     0 | medium   |
| D40  | The grid fast-preview path loses the explicit reorder flag                                                                                    | src/container-host.ts:987 (#compute)                       |     – |     0 | low      |
| D41  | Moving a mounted pane away and back can permanently lose its content measurement                                                              | src/container-host.ts:317 (#wire)                          |     – |     0 | medium   |
| D42  | A command can write the old strategy's state into the strategy that replaced it                                                               | src/container-host.ts:807 (command)                        |     – |     0 | medium   |
| D43  | Strategy state that is null gets replaced with the initial state on every read                                                                | src/container-host.ts:855 (#currentState)                  |     – |     0 | medium   |
| D44  | Split previews that succeed can be reported as ordinary layouts                                                                               | src/container-host.ts:1027 (#compute)                      |     – |     0 | medium   |
| D45  | Destroying a host leaves its cached pointer, scroll and natural measurements visible in the layout                                            | src/container-host.ts:860 (destroy)                        |     – |     0 | low      |
| D46  | Split previews ignore the panes' size hints                                                                                                   | src/container-host.ts:933 (#applySplitPreview)             |     – |     0 | medium   |
| D47  | The split preview can use a different axis than the group it commits                                                                          | src/container-host.ts:933 (#applySplitPreview)             |     – |     0 | low      |
| D48  | A leaf newly promoted to a container can return the cached layout from its old leaf shape                                                     | src/container-host.ts:281 (#wire)                          |     – |     0 | low      |
| D49  | A seam can restore placement into a pane that has since moved to another container                                                            | src/container-host.ts:679 (writePlacement)                 |     – |     0 | medium   |
| D50  | The fast grid preview path keeps a group in the layout even though the drop will remove it                                                    | src/container-host/compute.ts:90 (compute)                 |     – |     0 | medium   |
| D51  | Scrolling a wrapper element leaves pointer-driven layout at the old content-space point                                                       | src/container-host/dom.ts:160 (observePointer)             |     – |     0 | medium   |
| D52  | A chrome padding change made through an ancestor class does not re-measure the pane, leaving its natural size stale                           | src/container-host/dom.ts:109 (observeNatural)             |     – |     0 | medium   |
| D53  | Passing the same scroll point object again mutates the published layout in place without notifying subscribers                                | src/container-host/inputs.ts:43 (setScroll)                |     – |     0 | medium   |
| D54  | Destroy keeps the drag preview, so a destroyed host that is reattached shows the old preview again                                            | src/container-host/host.ts:285 (destroy)                   |     – |     0 | medium   |
| D55  | After a view change, pointer-driven layouts keep using the previous view transform                                                            | src/container-host/host.ts:159 (ContainerHost.setView)     |     – |     0 | medium   |
| D56  | A cell preview can keep a displacement priority that no longer applies after the preview is updated                                           | src/container-host/inputs.ts:60 (setPreview)               |     – |     0 | medium   |
| D57  | The typed ContainerHost.cellAt signature does not expose displacement priority to callers                                                     | src/container-host/host.ts:267 (ContainerHost.cellAt)      |     – |     0 | low      |
| D58  | The collapse cache can collide when a different empty group becomes the open one                                                              | src/container-host/inputs.ts:100 (collapseKey)             |     – |     0 | low      |
| D59  | Passing the same pointer point object again suppresses layout updates                                                                         | src/container-host/inputs.ts:89 (setPointer)               |     – |     0 | medium   |
| D60  | Passing the same natural measurement object again suppresses layout updates                                                                   | src/container-host/inputs.ts:21 (writeNatural)             |     – |     0 | medium   |
| D61  | Ancestor scrolling leaves pointer-driven layout centered on stale coordinates                                                                 | src/container-host/dom.ts:149 (observePointer)             |     – |     0 | medium   |
| D62  | A headless pointer survives host teardown and reattachment                                                                                    | src/container-host/host.ts:312 (destroy)                   |     – |     0 | low      |
| D63  | Fast preview drops a source measurement when the caller supplies an item without natural size                                                 | src/container-host/compute.ts:141 (compute)                |     – |     0 | medium   |
| D64  | Grid's fast insertion preview displaces a pane from its pinned slot                                                                           | src/container-host/compute.ts:131 (compute)                |     – |     0 | medium   |
| D65  | Drag-dependent collapse changes can leave an incoming preview at the wrong extent                                                             | src/container-host/inputs.ts:102 (collapseKey)             |     – |     0 | medium   |
| D66  | An ancestor transform change leaves a stationary pointer in stale layout coordinates                                                          | src/container-host/dom.ts:166 (observePointer)             |     – |     0 | medium   |
| D67  | A drop preview keeps the source pane's old natural size after it changes                                                                      | src/container-host/inputs.ts:21 (writeNatural)             |     – |     0 | medium   |
| D68  | Changing a view makes the core host measure the DOM directly, breaking DOM independence                                                       | src/container-host/host.ts:173 (setView)                   |     – |     0 | medium   |
| D69  | Fast grid preview leaves a group expanded even though the drop will empty it                                                                  | src/container-host/compute.ts:92 (compute)                 |     – |     0 | medium   |
| D70  | Max-content measurement can strip an inline width's CSS priority                                                                              | src/container-host/dom.ts:24 (maxContentWidth)             |     – |     0 | medium   |
| D71  | Max-content width stays stale after size-neutral attribute changes                                                                            | src/container-host/dom.ts:151 (observeNatural)             |     – |     0 | medium   |
| D72  | Reattaching a headless host carries the previous surface's scroll offset                                                                      | src/container-host/host.ts:315 (destroy)                   |     – |     0 | low      |
| D73  | Reusing a preview request object can leave the previous insertion on screen                                                                   | src/container-host/inputs.ts:87 (setPreview)               |     – |     0 | medium   |
| D74  | Destroying a source host leaves a destination preview using its discarded measurements                                                        | src/container-host/host.ts:324 (destroy)                   |     – |     0 | medium   |
| D75  | A CSS max-width can make max-content measurement report the wrapped width                                                                     | src/container-host/dom.ts:25 (maxContentWidth)             |     – |     0 | medium   |
| D76  | Pointer tracking misses ancestor scroll and transform changes across a shadow DOM boundary                                                    | src/container-host/dom.ts:206 (observePointer)             |     – |     0 | medium   |
| D77  | Fast reorder previews expose the dragged pane's old pinned index                                                                              | src/container-host/compute.ts:138 (compute)                |     – |     0 | low      |
| D78  | An incoming drop preview draws a pane that the destination's child filter excludes                                                            | src/container-host/compute.ts:77 (compute)                 |     – |     0 | medium   |
| D79  | If a resize moves the observed element while the pointer stays still, pointer-driven layout keeps the old coordinates                         | src/container-host/dom.ts:203 (observePointer)             |     – |     0 | medium   |
| D80  | A destroyed host still writes placement directly and goes around its former controlled placement owner                                        | src/container-host/host.ts:274 (writePlacement)            |     – |     0 | medium   |
| D81  | Content-sized width stays stale when a web font loads without resizing the measurement box                                                    | src/container-host/dom.ts:155 (observeNatural)             |     1 |     3 | medium   |
| D82  | Pointer coordinates stay stale when an animated transform preserves the bounding box                                                          | src/container-host/dom.ts:217 (observePointer)             |     1 |     3 | low      |
| D83  | Responsive chrome padding can leave the natural extent stale                                                                                  | src/container-host/dom.ts:145 (observeNatural)             |     1 |     1 | medium   |
| D84  | An incoming preview applies the destination filter to the source's old membership                                                             | src/container-host/compute.ts:73 (compute)                 |     1 |     2 | medium   |
| D85  | Reusing an insertion request can leave its geometry cached after an item changes                                                              | src/container-host/inputs.ts:92 (setPreview)               |     1 |     5 | medium   |
| D86  | Drag acceptance changes leave a promoted pane's preview at its old collapsed extent                                                           | src/container-host/inputs.ts:120 (collapseKey)             |     1 |     4 | medium   |
| D87  | A pinned sibling excluded by the filter can make a fast drag preview show the wrong order                                                     | src/container-host/compute.ts:143 (compute)                |     2 |     2 | medium   |
| D88  | Replacing a natural measurement can install observers after the host is destroyed                                                             | src/container-host/dom.ts:131 (observeNatural)             |     2 |     1 | low      |
| D89  | Width-by-content reports the border-box width when the measurement element uses border-box sizing                                             | src/container-host/dom.ts:33 (maxContentWidth)             |     2 |     3 | low      |
| D90  | An image load can leave the measured max-content width stale                                                                                  | src/container-host/dom.ts:158 (observeNatural)             |     3 |     2 | medium   |
| D91  | Rebinding natural measurement from a layout subscriber can leave an orphan observer                                                           | src/container-host/dom.ts:130 (observeNatural)             |     3 |     1 | low      |
| D92  | Mutating a reported natural size bypasses layout invalidation                                                                                 | src/container-host/host.ts:120 (ContainerHost.naturalSize) |     3 |     2 | low      |
| D93  | A cell preview can change acceptance when given an irrelevant child order                                                                     | src/container-host/compute.ts:136 (compute)                |     3 |     1 | medium   |
| D94  | Pointer-driven layout keeps following a captured pointer outside the container                                                                | src/container-host/dom.ts:243 (observePointer)             |     4 |     2 | medium   |
| D95  | An important logical width can override the max-content measurement                                                                           | src/container-host/dom.ts:24 (maxContentWidth)             |     5 |     1 | low      |
| D96  | Viewport observation can publish a size from a frame whose binding was replaced                                                               | src/container-host/dom.ts:69 (observe)                     |     5 |     1 | low      |
| D97  | Fast preview misses a collapse caused by an unsplit below a direct child                                                                      | src/container-host/compute.ts:89 (compute)                 |     5 |     1 | medium   |
| D98  | Preview retains a promoted pane's old geometry when its hints change                                                                          | src/container-host/compute.ts:86 (compute)                 |     5 |     1 | medium   |
| D99  | A pointer-enabled container misses a stationary pointer when the container enters under it                                                    | src/container-host/dom.ts:280 (observePointer)             |     5 |     1 | low      |
| D100 | A reserved placement key that fails later leaves an affordance only partly applied                                                            | src/container-host.ts:692 (#applyPlacements)               |     – |     0 | medium   |
| D101 | Destroying a host leaves its cached pointer, scroll and natural measurements visible in the layout                                            | src/container-host.ts:860 (destroy)                        |     – |     0 | low      |
| D102 | A leaf newly promoted to a container can return the cached layout from its old leaf shape                                                     | src/container-host.ts:281 (#wire)                          |     – |     0 | low      |
| D103 | Fast drop previews compute collapse extents from the current child order instead of the order after the drop                                  | src/container-host/compute.ts:137 (compute)                |     6 |     5 | medium   |
| D104 | A captured pointer keeps feeding pointer-driven layout after it leaves a rotated container's box                                              | src/container-host/dom.ts:258 (observePointer)             |     6 |     5 | medium   |
| D105 | A natural-size observer can write an old measurement onto a replacement child                                                                 | src/container-host/dom.ts:139 (observeNatural)             |     6 |     4 | medium   |
| D106 | An inherited style change alters the unwrapped (max-content) width without triggering a re-measure, so the natural width goes stale           | src/container-host/dom.ts:208 (observeNatural)             |     6 |     5 | medium   |
| D107 | setPreview throws when the insertion data carries custom metadata                                                                             | src/container-host/inputs.ts:94 (setPreview)               |     6 |     2 | low      |
| D108 | A second pointer can clear the first pointer's layout input                                                                                   | src/container-host/dom.ts:285 (observePointer)             |     6 |     3 | low      |
| D109 | Max-content measurement can reverse the inline width cascade                                                                                  | src/container-host/dom.ts:53 (maxContentWidth)             |     7 |     1 | medium   |
| D110 | A reused split request leaves stale preview geometry after a nested config change                                                             | src/container-host/inputs.ts:97 (setPreview)               |     7 |     2 | low      |
| D111 | Editing the view returned by ContainerHost.view mutates a published layout without notifying subscribers                                      | src/container-host/host.ts:183 (ContainerHost.view)        |     7 |     4 | medium   |
| D112 | Fast previews do not apply the active-item config that the drop applies to arriving panes                                                     | src/container-host/compute.ts:173 (compute)                |     8 |     1 | medium   |
| D113 | An arriving empty pane is sized from the destination's state before the arrival rather than after it                                          | src/container-host/compute.ts:119 (compute)                |     8 |     1 | medium   |
| D114 | A refused preview can keep stale collapse geometry that depends on the drag                                                                   | src/container-host/inputs.ts:121 (collapseKey)             |     8 |     1 | medium   |
| D115 | Drop previews apply the destination filter to the source's pre-drop placement, which the drop then changes                                    | src/container-host/compute.ts:80 (compute)                 |     9 |     1 | medium   |
| D116 | Max-content width measurement still lets a flex row stretch the measured box, so it reports the stretched width rather than the content width | src/container-host/dom.ts:32 (maxContentWidth)             |    10 |     1 | medium   |
| D117 | The host's layout result drops the rectangle channel definitions the strategy returned                                                        | src/container-host/compute.ts:195 (compute)                |    10 |     1 | low      |
| D118 | Hand-set previews keep every distinct drop plan they have seen until the preview is cleared, so retained plans grow without bound             | src/container-host/compute.ts:93 (runHostPreview)          |    11 |     3 | medium   |
| D119 | A split preview lays out the panes inside its new wrapper without the current drag input                                                      | src/container-host/outcome-preview.ts:195 (previewLayout)  |    11 |     5 | medium   |
| D120 | Nested content-width observers can keep re-triggering each other without end                                                                  | src/container-host/dom.ts:200 (observeNatural)             |    11 |     5 | high     |
| D121 | Split previews drop the sticky inset of the wrapper's slot                                                                                    | src/container-host/outcome-preview.ts:255 (previewLayout)  |    11 |     5 | medium   |
| D122 | Natural size goes stale when the measured element is also its own chrome element                                                              | src/container-host/dom.ts:173 (observeNatural)             |    11 |     3 | medium   |
| D123 | A host with a child filter drops split previews that target children it normally draws                                                        | src/container-host/outcome-preview.ts:218 (previewLayout)  |    11 |     1 | medium   |
| D124 | A hand-set drop preview reuses landing state that was calculated for an earlier viewport                                                      | src/container-host/outcome-preview.ts:126 (runPreview)     |    12 |     3 | medium   |
| D125 | An outer strategy can hide the source of a split preview that was laid out successfully                                                       | src/container-host/compute.ts:61 (compute)                 |    12 |     3 | medium   |
| D126 | An observed pointer stays active as a layout input after the browser window loses focus                                                       | src/container-host/dom.ts:281 (observePointer)             |    13 |     1 | medium   |
| D127 | A split preview drops the rotation angle of its wrapper's slot                                                                                | src/container-host/outcome-preview.ts:204 (previewLayout)  |    13 |     1 | medium   |
| D128 | Flattening a split preview drops the wrapper slot's visual channel definitions from the preview layout                                        | src/container-host/outcome-preview.ts:253 (previewLayout)  |    14 |     1 | low      |
| D129 | setPreview accepts preview fields meant for the strategy and then silently ignores them                                                       | src/container-host/host.ts:193 (setPreview)                |    15 |     1 | low      |
| D130 | When the source wrapper cannot place the source, the split preview keeps the displaced layout instead of falling back                         | src/container-host/outcome-preview.ts:202 (previewLayout)  |    15 |     1 | medium   |
