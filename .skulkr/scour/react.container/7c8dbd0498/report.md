# react.container: saturation

Repeated blind reviews of the area `react.container` (6 files, 1347 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.19. `skulkr scour report react.container` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       15 |  15 |       15 |  15 |   0 |          – |      – |        – | $0.24 |    $0.02 |     1.8 |
|   2 | codex  |       18 |   7 |       22 |  11 |  11 |       24.8 |    2.8 |    11.1% | $0.47 |    $0.03 |     2.3 |
|   3 | codex  |       13 |   3 |       25 |  11 |   6 |       31.7 |    6.7 |    15.1% | $0.45 |    $0.05 |     1.9 |
|   4 | codex  |       11 |   9 |       34 |  20 |   6 |       59.0 |   25.0 |    28.7% | $0.59 |    $0.05 |     3.5 |
|   5 | codex  |       10 |   4 |       38 |  19 |  11 |       51.1 |   13.1 |    21.7% | $0.55 |    $0.06 |     2.7 |
|   6 | codex  |        5 |   3 |       41 |  22 |  11 |       59.3 |   18.3 |    25.5% | $0.58 |    $0.07 |     2.9 |
|   7 | codex  |        8 |   5 |       46 |  26 |  12 |       70.1 |   24.1 |    28.5% | $0.58 |    $0.08 |     2.8 |
|   8 | codex  |        5 |   3 |       49 |  28 |  12 |       77.6 |   28.6 |    29.3% | $0.57 |    $0.08 |     2.4 |
|   9 | codex  |        8 |   1 |       50 |  25 |  15 |       68.5 |   18.5 |    23.6% | $0.52 |    $0.09 |     2.2 |
|  10 | codex  |        9 |   3 |       53 |  27 |  14 |       76.4 |   23.4 |    24.0% | $0.60 |    $0.10 |     2.9 |
|  11 | codex  |        8 |   6 |       59 |  33 |  14 |       94.4 |   35.4 |    28.2% | $0.64 |    $0.10 |     3.3 |
|  12 | codex  |        4 |   1 |       60 |  33 |  15 |       93.3 |   33.3 |    27.5% | $0.58 |    $0.11 |     3.3 |
|  13 | codex  |        6 |   4 |       64 |  37 |  15 |      106.1 |   42.1 |    29.9% | $0.54 |    $0.11 |     2.9 |
|  14 | codex  |        4 |   0 |       64 |  35 |  17 |       97.5 |   33.5 |    27.4% | $0.55 |    $0.12 |     3.4 |
|  15 | codex  |        6 |   2 |       66 |  37 |  15 |      108.6 |   42.6 |    28.2% | $0.51 |    $0.12 |     3.0 |
|  16 | codex  |        7 |   4 |       70 |  41 |  14 |      126.3 |   56.3 |    30.2% | $0.57 |    $0.12 |     2.9 |
|  17 | codex  |        6 |   1 |       71 |  41 |  15 |      123.7 |   52.7 |    29.5% | $0.46 |    $0.13 |     2.6 |
|  18 | codex  |        8 |   1 |       72 |  39 |  17 |      114.3 |   42.3 |    26.5% | $0.58 |    $0.13 |     3.6 |
|  19 | codex  |        6 |   1 |       73 |  40 |  15 |      123.5 |   50.5 |    26.5% | $0.43 |    $0.14 |     2.2 |
|  20 | codex  |        8 |   1 |       74 |  40 |  15 |      124.7 |   50.7 |    25.5% | $0.53 |    $0.14 |     3.2 |
|  21 | codex  |        7 |   2 |       76 |  42 |  15 |      132.0 |   56.0 |    26.2% | $0.47 |    $0.14 |     2.3 |
|  22 | codex  |        6 |   4 |       80 |  46 |  15 |      147.3 |   67.3 |    27.7% | $0.46 |    $0.14 |     2.2 |
|  23 | codex  |        7 |   3 |       83 |  47 |  17 |      145.1 |   62.1 |    27.1% | $0.55 |    $0.14 |     2.7 |
|  24 | codex  |        6 |   2 |       85 |  48 |  16 |      154.0 |   69.0 |    26.8% | $0.54 |    $0.15 |     3.1 |
|  25 | codex  |        8 |   2 |       87 |  47 |  19 |      142.8 |   55.8 |    25.0% | $0.60 |    $0.15 |     3.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        25 |       87 |       25.0 |   55.8 |    25.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                                 | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Chrome maps dispatch inherited object properties as handlers                                                                                                    | src/react/NodeRenderer.tsx:40 (resolveChrome)                         |     1 |     3 | medium   |
| D2  | Container retains every child ID it has ever displayed                                                                                                          | src/react/Container.tsx:505 (StoreContainer)                          |     1 |     3 | medium   |
| D3  | A drag preview remounts the chrome of content-sized panes                                                                                                       | src/react/Container.tsx:563 (StoreContainer)                          |     1 |     3 | medium   |
| D4  | Any pointer can move or release an active affordance drag                                                                                                       | src/react/AffordanceHandle.tsx:149 (AffordanceHandle)                 |     1 |     3 | medium   |
| D5  | Right-clicking and moving a seam resizes panes                                                                                                                  | src/react/AffordanceHandle.tsx:131 (AffordanceHandle)                 |     1 |     2 | medium   |
| D6  | Flow-mode reorder wrappers let the browser cancel touch drags                                                                                                   | src/react/Container.tsx:466 (StoreContainer)                          |     1 |     1 | medium   |
| D7  | Toggling fit leaves the drop target bound to a detached box                                                                                                     | src/react/Container.tsx:391 (StoreContainer)                          |     1 |     3 | medium   |
| D8  | Declarative Container accepts layout and gesture props it discards                                                                                              | src/react/Container.tsx:260 (Container)                               |     1 |     3 | medium   |
| D9  | Escape leaves the canceled drag holding pointer capture                                                                                                         | src/react/AffordanceHandle.tsx:228 (AffordanceHandle)                 |     1 |     1 | low      |
| D10 | Releasing an armed seam can throw after the target is locked                                                                                                    | src/react/AffordanceHandle.tsx:81 (AffordanceHandle)                  |     1 |     2 | medium   |
| D11 | Memoized JSX children disappear from sibling-order reconciliation                                                                                               | src/react/ParentContext.tsx:64 (useChildRegistry)                     |     1 |    25 | medium   |
| D12 | Isolated child renders accumulate duplicate registry entries indefinitely                                                                                       | src/react/ParentContext.tsx:57 (useChildRegistry)                     |     1 |     4 | medium   |
| D13 | A second Provider over the same store can take over a live sibling's node                                                                                       | src/react/Provider.tsx:41 (Provider)                                  |     1 |     2 | medium   |
| D14 | NodeRenderer does not mount nested strategies as the concepts guide promises                                                                                    | src/react/NodeRenderer.tsx:66 (NodeRenderer)                          |     1 |     1 | medium   |
| D15 | Perpendicular arrows on a focused gutter cannot navigate panes                                                                                                  | src/react/AffordanceHandle.tsx:281 (AffordanceHandle)                 |     1 |     1 | medium   |
| D16 | Auto-measured scroll layouts keep resizing their own viewport                                                                                                   | src/react/Container.tsx:386 (StoreContainer)                          |     2 |     1 | high     |
| D17 | Declarative children attach implicitly to the wrong parent in the store                                                                                         | src/react/Container.tsx:269 (DeclarativeContainer)                    |     2 |     2 | medium   |
| D18 | Content-sized panes cannot be added to a packer unless a fallback size is given                                                                                 | src/react/Container.tsx:517 (StoreContainer)                          |     2 |     1 | medium   |
| D19 | On a frozen grid seam, scrolling counts as resize travel                                                                                                        | src/react/AffordanceHandle.tsx:169 (AffordanceHandle)                 |     2 |     2 | medium   |
| D20 | Home and End move a grid span by only one cell instead of to the end                                                                                            | src/react/AffordanceHandle.tsx:281 (AffordanceHandle)                 |     2 |     2 | medium   |
| D21 | Drop insertion under raise follows DOM order, which no longer matches the visual order                                                                          | src/react/Container.tsx:507 (StoreContainer)                          |     2 |     7 | medium   |
| D22 | Clicking a close button bubbles into click-raise, which can throw                                                                                               | src/react/Container.tsx:347 (StoreContainer)                          |     2 |     1 | medium   |
| D23 | If hide permission changes while a hide is armed, releasing it destroys the node instead of hiding it                                                           | src/react/AffordanceHandle.tsx:88 (AffordanceHandle)                  |     3 |     1 | high     |
| D24 | When Suspense retries a render below Provider, Provider can treat its own earlier registration as a duplicate Provider                                          | src/react/Provider.tsx:41 (Provider)                                  |     3 |     1 | medium   |
| D25 | Chrome dispatch skips the handler registered for an empty-string kind                                                                                           | src/react/NodeRenderer.tsx:40 (resolveChrome)                         |     3 |     1 | low      |
| D26 | A separator announces its movement axis as its physical orientation, so assistive tech reports the wrong orientation                                            | src/react/AffordanceHandle.tsx:387 (AffordanceHandle)                 |     4 |     1 | medium   |
| D27 | Hiding one pane can overwrite a concurrent size edit to an unrelated sibling                                                                                    | src/react/AffordanceHandle.tsx:76 (AffordanceHandle)                  |     4 |     2 | medium   |
| D28 | Auto-measured containers without a scroll ref drop overflow at the leading edge                                                                                 | src/react/Container.tsx:395 (StoreContainer)                          |     4 |     2 | medium   |
| D29 | A container with no chrome silently discards its overlay and affordances                                                                                        | src/react/Container.tsx:455 (StoreContainer)                          |     4 |     2 | medium   |
| D30 | Split preview options are silently dropped in CSS flow mode                                                                                                     | src/react/Container.tsx:465 (StoreContainer)                          |     4 |     1 | medium   |
| D31 | A pane hidden by a drag preview keeps its interactive controls in the tab order                                                                                 | src/react/Container.tsx:552 (StoreContainer)                          |     4 |     2 | medium   |
| D32 | Root keeps rendering the previous store after its store prop changes                                                                                            | src/react/NodeRenderer.tsx:88 (Root)                                  |     4 |     2 | medium   |
| D33 | Flow geometry does not observe a pane that becomes visible after mount                                                                                          | src/react/Container.tsx:345 (StoreContainer)                          |     4 |     1 | medium   |
| D34 | Chrome of a store container cannot tell from the layout context which node is the preview source                                                                | src/react/Container.tsx:417 (StoreContainer)                          |     4 |     1 | low      |
| D35 | A declarative Container provides no layout context of its own, so its descendants read the enclosing container's layout                                         | src/react/Container.tsx:289 (DeclarativeContainer)                    |     5 |     1 | medium   |
| D36 | Pressing Enter during a pointer bury commits it before the pointer is released                                                                                  | src/react/AffordanceHandle.tsx:294 (onKeyDown)                        |     5 |     1 | medium   |
| D37 | If pointer capture fails on pointerdown, the seam can stay in drag mode for good                                                                                | src/react/AffordanceHandle.tsx:143 (onPointerDown)                    |     5 |     1 | medium   |
| D38 | An overlay callback reads the enclosing layout instead of its own container's layout                                                                            | src/react/Container.tsx:457 (StoreContainer)                          |     5 |     1 | medium   |
| D39 | A clipped quantized gutter jumps to a new position as soon as the pointer starts dragging it                                                                    | src/react/AffordanceHandle.tsx:222 (AffordanceHandle)                 |     6 |     3 | medium   |
| D40 | A split preview stays drawn at a sticky pane's old position after the pane moves                                                                                | src/react/Container.tsx:588 (StoreContainer)                          |     6 |     4 | medium   |
| D41 | An element split preview can paint underneath the pane it is meant to cover                                                                                     | src/react/Container.tsx:681 (StoreContainer)                          |     6 |     2 | medium   |
| D42 | A chrome component's hooks run on NodeRenderer's conditional hook path, so the hook order can change between renders                                            | src/react/NodeRenderer.tsx:74 (NodeRenderer)                          |     7 |     2 | medium   |
| D43 | Changing fit remounts every pane, which resets each pane's local state                                                                                          | src/react/Container.tsx:459 (StoreContainer)                          |     7 |     4 | medium   |
| D44 | Grabbing a grid track seam in a padded grid makes the seam jump under the pointer                                                                               | src/react/AffordanceHandle.tsx:185 (AffordanceHandle)                 |     7 |     1 | medium   |
| D45 | When a scrolled sticky seam hides a pane, the pre-drag sizes are not restored                                                                                   | src/react/AffordanceHandle.tsx:91 (AffordanceHandle)                  |     7 |     1 | medium   |
| D46 | Fit without a designed viewport still clips the container and discards its view                                                                                 | src/react/Container.tsx:459 (StoreContainer)                          |     7 |     1 | low      |
| D47 | After fit is toggled, flow geometry keeps observing the old, detached box instead of the new one                                                                | src/react/Container.tsx:458 (StoreContainer)                          |     8 |     1 | medium   |
| D48 | A seam commit can still close a pane after its parent is locked against arrangement                                                                             | src/react/AffordanceHandle.tsx:100 (AffordanceHandle commit callback) |     8 |     3 | medium   |
| D49 | During a resize in a portaled iframe, Escape never reaches the cancel listener because the listener is bound to the wrong document, so the drag is not canceled | src/react/AffordanceHandle.tsx:313 (AffordanceHandle)                 |     8 |     2 | medium   |
| D50 | When a child unregisters, the registry's forget does not re-render a stable Zone, so the Zone keeps the removed child's ID until something else makes it render | src/react/ParentContext.tsx:56 (useChildRegistry.forget)              |     9 |     1 | low      |
| D51 | A fast pointer push past a seam's floor can skip arming the bury, so the pane is not buried                                                                     | src/react/AffordanceHandle.tsx:133 (AffordanceHandle.advanceBury)     |    10 |     1 | medium   |
| D52 | A seam drag ignores motion delivered with the pointerup event, so the final movement is lost                                                                    | src/react/AffordanceHandle.tsx:269 (AffordanceHandle.onPointerUp)     |    10 |     1 | medium   |
| D53 | Switching a pane to content sizing remounts it, which discards its local UI state                                                                               | src/react/Container.tsx:595 (StoreContainer)                          |    10 |     1 | medium   |
| D54 | An inline chrome callback is treated as a new component type on each host re-render, so every pane remounts                                                     | src/react/NodeRenderer.tsx:73 (NodeRenderer)                          |    11 |     1 | medium   |
| D55 | When Root's store is replaced by one with matching node IDs, the keyed chrome is reused and carries the old store's component state                             | src/react/NodeRenderer.tsx:99 (RootList)                              |    11 |     1 | medium   |
| D56 | A directly mounted Container keeps rendering and accepting drops after its node is hidden                                                                       | src/react/Container.tsx:522 (StoreContainer)                          |    11 |     1 | medium   |
| D57 | Switching between flow and placed layout remounts pane chrome, which discards its local state                                                                   | src/react/Container.tsx:550 (StoreContainer)                          |    11 |     1 | medium   |
| D58 | An unfitted Container inserts an extra DOM ancestor, which breaks existing direct-child CSS selectors                                                           | src/react/Container.tsx:463 (StoreContainer)                          |    11 |     1 | medium   |
| D59 | The flow split shade stays at stale geometry after CSS moves a flow pane                                                                                        | src/react/Container.tsx:319 (FlowSplitPreview)                        |    11 |     2 | low      |
| D60 | A CSS flow container still cedes drops as if it rendered a stack body                                                                                           | src/react/Container.tsx:419 (StoreContainer)                          |    12 |     1 | medium   |
| D61 | An inline overlay callback is treated as a new component on each parent re-render, so its subtree remounts                                                      | src/react/Container.tsx:541 (StoreContainer)                          |    13 |     3 | medium   |
| D62 | A seam armed to bury a pane can still destroy that pane after it has moved to another container                                                                 | src/react/AffordanceHandle.tsx:123 (AffordanceHandle bury commit)     |    13 |     3 | medium   |
| D63 | On an end-aligned grid seam, arrow keys move the seam the opposite way from a pointer drag                                                                      | src/react/AffordanceHandle.tsx:403 (AffordanceHandle onKeyDown)       |    13 |     1 | medium   |
| D64 | A pane that no chrome matches still renders as an empty keyboard focus target                                                                                   | src/react/Container.tsx:620 (StoreContainer)                          |    13 |     1 | medium   |
| D65 | Switching the node a standalone NodeRenderer shows keeps the previous node's chrome state                                                                       | src/react/NodeRenderer.tsx:82 (NodeRenderer)                          |    15 |     1 | medium   |
| D66 | In flow mode, raising focus on press moves the pane that is being pressed                                                                                       | src/react/Container.tsx:552 (StoreContainer)                          |    15 |     1 | medium   |
| D67 | A resize lock refuses the seam drag, but releasing the seam still buries or destroys the pane                                                                   | src/react/AffordanceHandle.tsx:115 (AffordanceHandle permitsBury)     |    16 |     5 | medium   |
| D68 | Reordering a flow pane after a raise reshuffles unrelated panes                                                                                                 | src/react/Container.tsx:448 (StoreContainer)                          |    16 |     3 | medium   |
| D69 | The flow split preview paints behind the pane it previews                                                                                                       | src/react/Container.tsx:335 (FlowSplitPreview)                        |    16 |     3 | medium   |
| D70 | Overlay implementations that use hooks are called inline, so switching between them throws or reuses unrelated hook state                                       | src/react/Container.tsx:75 (OverlaySlot)                              |    16 |     2 | medium   |
| D71 | With raise configured, a flow pane that is shown again is drawn in the last flow slot instead of at its childOrder position                                     | src/react/Container.tsx:580 (StoreContainer)                          |    17 |     4 | medium   |
| D72 | The imperative README example renders an empty container                                                                                                        | src/react/Container.tsx:394 (StoreContainer)                          |    18 |     1 | low      |
| D73 | Click-raise has no visual effect on ordinary block-flow panes                                                                                                   | src/react/Container.tsx:604 (StoreContainer)                          |    19 |     1 | low      |
| D74 | NodeRenderer renders nodes that are registered in the store but have not been shown yet                                                                         | src/react/NodeRenderer.tsx:77 (NodeRenderer)                          |    20 |     1 | low      |
| D75 | Dragging a floating window off a sticky fill pane makes the window drift away from the point where the pointer grabbed it                                       | src/react/AffordanceHandle.tsx:305 (AffordanceHandle.onPointerDown)   |    21 |     1 | medium   |
| D76 | Bury overshoot loses pixels across pointer events that arrive before React commits the new bounds                                                               | src/react/AffordanceHandle.tsx:186 (AffordanceHandle.advanceBury)     |    21 |     2 | medium   |
| D77 | A child inserted into the middle of a raised flow container is drawn in the last slot instead of at its childOrder position                                     | src/react/Container.tsx:613 (StoreContainer)                          |    22 |     4 | medium   |
| D78 | An already-armed seam still buries the pane on release after the pane's resize floor has moved away                                                             | src/react/AffordanceHandle.tsx:135 (AffordanceHandle gesture commit)  |    22 |     1 | medium   |
| D79 | Switching between flow and placed layout remounts the container overlay, which discards its state                                                               | src/react/Container.tsx:591 (StoreContainer)                          |    22 |     1 | low      |
| D80 | When hook-using chrome handlers are swapped in the same slot, they share hook state because they are called inline                                              | src/react/NodeRenderer.tsx:82 (NodeRenderer)                          |    22 |     4 | medium   |
| D81 | A resize that has no pointer capture stops following the pointer once it leaves the handle                                                                      | src/react/AffordanceHandle.tsx:324 (AffordanceHandle)                 |    23 |     2 | medium   |
| D82 | Holding a strip seam can switch the resize to a different pair of panes mid-gesture                                                                             | src/react/AffordanceHandle.tsx:204 (AffordanceHandle.movePointer)     |    23 |     1 | medium   |
| D83 | Taking gutters out of the tab order also blocks programmatic keyboard access to them                                                                            | src/react/AffordanceHandle.tsx:508 (AffordanceHandle)                 |    23 |     1 | low      |
| D84 | After a sibling is raised, a dropped pane can stay in its old CSS order slot instead of moving to its new position                                              | src/react/Container.tsx:470 (StoreContainer)                          |    24 |     2 | medium   |
| D85 | Preview hit testing can pick panes that have no chrome and render nothing as drop targets                                                                       | src/react/Container.tsx:471 (StoreContainer)                          |    24 |     1 | medium   |
| D86 | Reordering keyed JSX children of a stateful child list does not update the registry, so the store's child order stays stale                                     | src/react/ParentContext.tsx:52 (useChildRegistry)                     |    25 |     1 | medium   |
| D87 | A zoomed-out scroll frame crops panes when the container has an authored margin                                                                                 | src/react/Container.tsx:502 (StoreContainer)                          |    25 |     1 | medium   |
