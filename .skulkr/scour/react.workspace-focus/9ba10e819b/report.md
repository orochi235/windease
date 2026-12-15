# react.workspace-focus: saturation

Repeated blind reviews of the area `react.workspace-focus` (8 files, 1161 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.16. `skulkr scour report react.workspace-focus` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       17 |  17 |       17 |  17 |   0 |          – |      – |        – | $0.29 |    $0.02 |     2.4 |
|   2 | codex  |       10 |   1 |       18 |   9 |   9 |       20.3 |    2.3 |    11.1% | $0.44 |    $0.04 |     1.8 |
|   3 | codex  |       15 |   4 |       22 |  10 |   4 |       30.3 |    8.3 |    17.0% | $0.45 |    $0.05 |     2.1 |
|   4 | codex  |        8 |   8 |       30 |  18 |   4 |       60.4 |   30.4 |    31.4% | $0.53 |    $0.06 |     2.5 |
|   5 | codex  |        7 |   1 |       31 |  13 |  10 |       37.8 |    6.8 |    16.5% | $0.49 |    $0.07 |     2.3 |
|   6 | codex  |       10 |   3 |       34 |  16 |   4 |       60.7 |   26.7 |    21.7% | $0.53 |    $0.08 |     2.4 |
|   7 | codex  |        6 |   2 |       36 |  17 |   5 |       60.8 |   24.8 |    21.2% | $0.46 |    $0.09 |     2.4 |
|   8 | codex  |        8 |   1 |       37 |  15 |   8 |       49.3 |   12.3 |    16.1% | $0.45 |    $0.10 |     1.8 |
|   9 | codex  |        7 |   5 |       42 |  19 |   9 |       59.8 |   17.8 |    19.3% | $0.51 |    $0.10 |     2.7 |
|  10 | codex  |        8 |   2 |       44 |  17 |  12 |       54.8 |   10.8 |    15.3% | $0.40 |    $0.10 |     2.3 |
|  11 | codex  |        8 |   5 |       49 |  21 |  12 |       65.7 |   16.7 |    18.1% | $0.47 |    $0.10 |     3.0 |
|  12 | codex  |        5 |   3 |       52 |  24 |  12 |       74.0 |   22.0 |    20.2% | $0.41 |    $0.10 |     2.6 |
|  13 | codex  |        9 |   6 |       58 |  29 |  12 |       90.3 |   32.3 |    23.0% | $0.65 |    $0.11 |     4.4 |
|  14 | codex  |        8 |   5 |       63 |  34 |  11 |      111.8 |   48.8 |    25.7% | $0.54 |    $0.11 |     3.5 |
|  15 | codex  |        8 |   3 |       66 |  34 |  13 |      107.5 |   41.5 |    24.1% | $0.55 |    $0.11 |     3.6 |
|  16 | codex  |        6 |   1 |       67 |  34 |  12 |      112.2 |   45.2 |    23.2% | $0.55 |    $0.12 |     3.1 |
|  17 | codex  |        8 |   4 |       71 |  38 |  12 |      127.6 |   56.6 |    24.7% | $0.50 |    $0.12 |     3.3 |
|  18 | codex  |        6 |   2 |       73 |  38 |  14 |      121.7 |   48.7 |    23.7% | $0.38 |    $0.12 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       10 |       12.3 |    2.3 |    18.4% |       – |
| all sources | Chao2     |        18 |       73 |       18.0 |   48.7 |    23.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                   | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | Constructing a layout host during render leaks store subscriptions when React discards the render                                  | src/react/useContainerLayout.ts:127 (useContainerLayout)                |     1 |     3 | medium   |
| D2  | Split previews ignore changes to the prospective group's config                                                                    | src/react/useContainerLayout.ts:151 (useContainerLayout)                |     1 |     2 | medium   |
| D3  | Replacing a scroller under a stable ref leaves layout attached to the old element                                                  | src/react/useContainerLayout.ts:315 (useScrollOffset)                   |     1 |     3 | medium   |
| D4  | Clearing an explicit viewport can leave the old dimensions active indefinitely                                                     | src/react/useContainerLayout.ts:142 (useContainerLayout)                |     1 |     1 | low      |
| D5  | Turning off scroll tracking leaves sticky panes at the old scroll offset                                                           | src/react/useContainerLayout.ts:318 (useScrollOffset)                   |     1 |     3 | medium   |
| D6  | Overflow-origin compensation is lost when a scroller is attached late                                                              | src/react/useContainerLayout.ts:403 (useOverflowOrigin)                 |     1 |     2 | medium   |
| D7  | Pointer-fed strategies receive screen pixels in a zoomed container                                                                 | src/react/useContainerLayout.ts:177 (useContainerLayout)                |     1 |     1 | medium   |
| D8  | A workspace zoom keeps the root's inline dimensions                                                                                | src/react/styles.css:175 (zoomed workspace root rule)                   |     1 |     3 | medium   |
| D9  | An outer handle-reorder source disables touch scrolling on a nested hold grip                                                      | src/react/styles.css:132 (handle reorder touch-action rule)             |     1 |     3 | medium   |
| D10 | Discarded preset renders leave their store nodes registered                                                                        | src/react/useNodeBinding.ts:174 (registerWithOwner)                     |     1 |     5 | medium   |
| D11 | Retrying an abandoned preset can either reject its own ID or inherit a stale node                                                  | src/react/useNodeBinding.ts:196 (useNodeBinding)                        |     1 |     3 | medium   |
| D12 | A preset's cleanup unregisters an imperative replacement with the same ID                                                          | src/react/useNodeBinding.ts:266 (useNodeBinding)                        |     1 |     3 | medium   |
| D13 | Strict Mode replay can rehome imperative children of a zone that stays mounted                                                     | src/react/useNodeBinding.ts:268 (useNodeBinding)                        |     1 |     2 | medium   |
| D14 | Gesture events can invoke callbacks from a suspended render                                                                        | src/react/useGesture.ts:13 (useGesture)                                 |     1 |     3 | medium   |
| D15 | Hiding and revealing a container can leave resize animation suppression stuck                                                      | src/react/useSettle.ts:51 (useViewportResized)                          |     1 |     3 | low      |
| D16 | An auto-measured scroll layout alternates between the viewport and the overflow extent                                             | src/react/useContainerLayout.ts:148 (useContainerLayout)                |     1 |     1 | high     |
| D17 | The React affordance API documents persistent strategy state as unsnapshotted                                                      | src/react/useContainerLayout.ts:41 (ContainerLayout.dispatchAffordance) |     1 |     1 | low      |
| D18 | A throttled store can make a newly mounted preset register its node twice                                                          | src/react/useNodeBinding.ts:250 (useNodeBinding)                        |     2 |     1 | high     |
| D19 | Fitted zones keep observing a detached frame after their wrapper element changes                                                   | src/react/useContainerLayout.ts:261 (useViewBinding)                    |     3 |     2 | medium   |
| D20 | Releasing one touch seam resumes resize animations while another touch drag is still active                                        | src/react/useSettle.ts:74 (useSettle)                                   |     3 |     1 | low      |
| D21 | Inline WorkspaceRoot styles override the hidden workspace state rule                                                               | src/react/styles.css:170 (workspace state rules)                        |     3 |     1 | medium   |
| D22 | The stylesheet's import example names a package path that is not exported                                                          | src/react/styles.css:34 (stylesheet import example)                     |     3 |     1 | low      |
| D23 | An outer hold source's touch policy disables text selection on grips that belong to nested sources                                 | src/react/styles.css:143 (hold touch policy)                            |     4 |     5 | low      |
| D24 | With a throttled store, JSX presets re-render in a loop until React hits its update-depth limit                                    | src/react/useNodeBinding.ts:182 (useNodeBinding)                        |     4 |     5 | high     |
| D25 | A valid numeric pin can throw if it is applied before the node's siblings have registered                                          | src/react/useNodeBinding.ts:135 (useNodeBinding)                        |     4 |     3 | medium   |
| D26 | When a child replaces the element behind a ref, the binding stays on the previous element                                          | src/react/useContainerLayout.ts:104 (useElementBinding)                 |     4 |    15 | medium   |
| D27 | Zooming a scrolling desktop makes its left and top overflow impossible to scroll to                                                | src/react/useContainerLayout.ts:409 (scrollExtentStyle)                 |     4 |     4 | medium   |
| D28 | A child's layout effect can release a gesture using the previous render's callbacks                                                | src/react/useGesture.ts:20 (useGesture)                                 |     4 |     3 | medium   |
| D29 | A strategy-provider render that React discards can reset a live container's view                                                   | src/react/strategies.tsx:39 (StrategyRegistryProvider)                  |     4 |     1 | medium   |
| D30 | A text field inside a reorder grip blocks touch scrolling but never starts a drag                                                  | src/react/styles.css:138 (handle touch policy)                          |     4 |     1 | medium   |
| D31 | The workspace root's minimum size from the stylesheet overrides the zoomed dimensions                                              | src/react/styles.css:181 (zoomed workspace root rule)                   |     5 |     2 | medium   |
| D32 | Moving a preset between JSX branches reports a duplicate ID during a valid remount                                                 | src/react/useNodeBinding.ts:125 (useNodeBinding)                        |     6 |     1 | medium   |
| D33 | A consumer's fixed numeric margin scrolls the container on mount                                                                   | src/react/useContainerLayout.ts:454 (useOverflowOrigin)                 |     6 |     1 | low      |
| D34 | Content sizing measures the wrong axis in vertical writing mode                                                                    | src/react/styles.css:198 (measurement box rules)                        |     6 |     2 | low      |
| D35 | A gesture can commit an updated target while the hook still exposes the old one                                                    | src/react/useGesture.ts:47 (useGesture)                                 |     7 |     2 | medium   |
| D36 | A suspended or discarded render reorders panels in the store using an order prop that never committed                              | src/react/useNodeBinding.ts:162 (useNodeBinding)                        |     7 |     2 | medium   |
| D37 | Replacing a JSX zone permanently drops separately mounted panels that still target its id                                          | src/react/useNodeBinding.ts:159 (useNodeBinding)                        |     8 |     6 | medium   |
| D38 | Removing a measured element leaves its last measured viewport published indefinitely                                               | src/react/useContainerLayout.ts:191 (useContainerLayout)                |     9 |     3 | medium   |
| D39 | A preset silently loses its binding when it is moved to a replacement store that already holds a node with its id                  | src/react/useNodeBinding.ts:230 (useNodeBinding)                        |     9 |     1 | low      |
| D40 | A default (unzoomed) Zone clips the negative overflow its scroll wrapper exists to reveal                                          | src/react/useContainerLayout.ts:436 (scrollExtentStyle)                 |     9 |     1 | medium   |
| D41 | Snapshotted preset nodes keep JSX owner ids that do not exist in the store they are hydrated into                                  | src/react/useNodeBinding.ts:175 (useNodeBinding)                        |     9 |     1 | medium   |
| D42 | A custom seam that has been unmounted can still commit a gesture before the passive cleanup cancels it                             | src/react/useGesture.ts:50 (useGesture)                                 |     9 |     2 | medium   |
| D43 | Removing a zone brings back a panel that was dragged into it                                                                       | src/react/useNodeBinding.ts:212 (useNodeBinding)                        |    10 |     2 | medium   |
| D44 | A zoomed workspace root stays confined to its old grid area                                                                        | src/react/styles.css:190 (zoomed workspace root rule)                   |    10 |     1 | medium   |
| D45 | When a zone is replaced, a panel it keeps can have its valid pin rejected                                                          | src/react/useNodeBinding.ts:188 (useNodeBinding)                        |    11 |     1 | medium   |
| D46 | A changing overflow margin can overwrite a margin the consumer set explicitly                                                      | src/react/useContainerLayout.ts:460 (useOverflowOrigin)                 |    11 |     1 | medium   |
| D47 | The documented inline reorder grip does not claim touch swipes                                                                     | src/react/styles.css:137 (handle-only reorder scope)                    |    11 |     4 | medium   |
| D48 | A workspace root's placement margin leaves gaps when it is zoomed                                                                  | src/react/styles.css:190 (zoomed workspace root rule)                   |    11 |     1 | low      |
| D49 | Rehoming publishes store moves for panels that JSX is about to destroy                                                             | src/react/useNodeBinding.ts:211 (useNodeBinding)                        |    11 |     1 | medium   |
| D50 | Replacing a preset strands its surviving grandchildren outside the store                                                           | src/react/useNodeBinding.ts:248 (useNodeBinding teardown)               |    12 |     1 | medium   |
| D51 | Leading overflow shifts the layout origin the wrong way in right-to-left scrollers                                                 | src/react/useContainerLayout.ts:537 (useOverflowOrigin)                 |    12 |     1 | medium   |
| D52 | Handle-only touch reordering loses its touch-action policy in browsers without CSS @scope support                                  | src/react/styles.css:134 (handle-only reorder touch styles)             |    12 |     1 | low      |
| D53 | React gestures bypass the store's synchronous undo transaction check                                                               | src/react/useGesture.ts:37 (useGesture)                                 |    13 |     1 | medium   |
| D54 | A parent arrange lock set in the same commit arrives too late to block a child's pin                                               | src/react/useNodeBinding.ts:310 (useNodeBinding)                        |    13 |     1 | medium   |
| D55 | A retained JSX panel does not recover when its replacement parent is registered imperatively through the store                     | src/react/useNodeBinding.ts:193 (useNodeBinding)                        |    13 |     5 | medium   |
| D56 | Custom resize seams leave settle animation enabled while the pointer is moving                                                     | src/react/useSettle.ts:84 (useSettle)                                   |    13 |     1 | medium   |
| D57 | Smooth-scrolling scrollers animate the overflow-origin correction, which has to land in the same frame                             | src/react/useContainerLayout.ts:565 (useOverflowOrigin)                 |    13 |     1 | medium   |
| D58 | When only some children re-render, the declared sibling order can end up reversed                                                  | src/react/useNodeBinding.ts:282 (useNodeBinding)                        |    13 |     1 | low      |
| D59 | An abandoned preset render leaves an entry in its parent's child registry                                                          | src/react/useNodeBinding.ts:313 (useNodeBinding)                        |    14 |     1 | medium   |
| D60 | A recovered binding keeps waiting on its old parent after a prop change                                                            | src/react/useNodeBinding.ts:198 (useNodeBinding)                        |    14 |     2 | medium   |
| D61 | Logical margins can trigger overflow-origin compensation for a margin the layout did not apply                                     | src/react/useContainerLayout.ts:515 (useOverflowOrigin)                 |    14 |     3 | medium   |
| D62 | A zoomed-out scrolling layout's scroll extent lets it scroll past its rendered content                                             | src/react/useContainerLayout.ts:490 (scrollExtentStyle)                 |    14 |     1 | medium   |
| D63 | Host positioning rules can keep a zoomed workspace root in normal flow                                                             | src/react/styles.css:185 (zoomed workspace root rule)                   |    14 |     2 | medium   |
| D64 | Recovering a retained container Panel can try to promote a record that does not exist                                              | src/react/useNodeBinding.ts:300 (useNodeBinding)                        |    15 |     1 | medium   |
| D65 | Initial fitting can paint at identity before the host subscription takes effect                                                    | src/react/useContainerLayout.ts:210 (useDropContainerLayout)            |    15 |     1 | medium   |
| D66 | Rehoming can lose its surviving child when an explicit child unmounts first                                                        | src/react/useNodeBinding.ts:288 (useNodeBinding)                        |    15 |     1 | medium   |
| D67 | A turned placement silently drops its collapse clipping                                                                            | src/react/useContainerLayout.ts:436 (placedPaneStyle)                   |    16 |     1 | low      |
| D68 | After an unmount cancels the gesture, the Gesture the hook returns can still report itself active                                  | src/react/useGesture.ts:49 (useGesture)                                 |    17 |     1 | low      |
| D69 | Overflow-origin compensation assumes the scroller uses horizontal writing, so it corrects the wrong axis in vertical writing modes | src/react/useContainerLayout.ts:640 (useOverflowOrigin)                 |    17 |     2 | medium   |
| D70 | A zoomed-out scroll frame clips content when the box has margins set by the author                                                 | src/react/useContainerLayout.ts:572 (zoomedScrollFrame)                 |    17 |     2 | medium   |
| D71 | A pending container promotion can throw when the new subtree already has grandchildren                                             | src/react/useNodeBinding.ts:358 (useNodeBinding layout effect)          |    17 |     1 | medium   |
| D72 | Rehoming destroys a mounted JSX child that lies outside the removed parent's subtree                                               | src/react/useNodeBinding.ts:302 (useNodeBinding)                        |    18 |     1 | medium   |
| D73 | Logical size limits (min/max inline/block size) set by a consumer class still constrain a zoomed workspace root                    | src/react/styles.css:185 (zoomed workspace root rule)                   |    18 |     1 | low      |
