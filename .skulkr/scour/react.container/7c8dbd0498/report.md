# react.container: saturation

Repeated blind reviews of the area `react.container` (6 files, 1347 lines) at the frozen commit
`7c8dbd0498`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report react.container` rewrites this file from the ledger.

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
|   5 | codex  |       10 |   4 |       38 |  19 |  10 |       52.4 |   14.4 |    21.8% | $0.55 |    $0.06 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       38 |        5.0 |   14.4 |    21.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------|------:|------:|----------|
| D1  | Chrome maps dispatch inherited object properties as handlers                                                            | src/react/NodeRenderer.tsx:40 (resolveChrome)         |     1 |     3 | medium   |
| D2  | Container retains every child ID it has ever displayed                                                                  | src/react/Container.tsx:505 (StoreContainer)          |     1 |     3 | medium   |
| D3  | A drag preview remounts the chrome of content-sized panes                                                               | src/react/Container.tsx:563 (StoreContainer)          |     1 |     3 | medium   |
| D4  | Any pointer can move or release an active affordance drag                                                               | src/react/AffordanceHandle.tsx:149 (AffordanceHandle) |     1 |     3 | medium   |
| D5  | Right-clicking and moving a seam resizes panes                                                                          | src/react/AffordanceHandle.tsx:131 (AffordanceHandle) |     1 |     2 | medium   |
| D6  | Flow-mode reorder wrappers let the browser cancel touch drags                                                           | src/react/Container.tsx:466 (StoreContainer)          |     1 |     1 | medium   |
| D7  | Toggling fit leaves the drop target bound to a detached box                                                             | src/react/Container.tsx:391 (StoreContainer)          |     1 |     3 | medium   |
| D8  | Declarative Container accepts layout and gesture props it discards                                                      | src/react/Container.tsx:260 (Container)               |     1 |     3 | medium   |
| D9  | Escape leaves the canceled drag holding pointer capture                                                                 | src/react/AffordanceHandle.tsx:228 (AffordanceHandle) |     1 |     1 | low      |
| D10 | Releasing an armed seam can throw after the target is locked                                                            | src/react/AffordanceHandle.tsx:81 (AffordanceHandle)  |     1 |     3 | medium   |
| D11 | Memoized JSX children disappear from sibling-order reconciliation                                                       | src/react/ParentContext.tsx:64 (useChildRegistry)     |     1 |     5 | medium   |
| D12 | Isolated child renders accumulate duplicate registry entries indefinitely                                               | src/react/ParentContext.tsx:57 (useChildRegistry)     |     1 |     4 | medium   |
| D13 | A second Provider over the same store can take over a live sibling's node                                               | src/react/Provider.tsx:41 (Provider)                  |     1 |     2 | medium   |
| D14 | NodeRenderer does not mount nested strategies as the concepts guide promises                                            | src/react/NodeRenderer.tsx:66 (NodeRenderer)          |     1 |     1 | medium   |
| D15 | Perpendicular arrows on a focused gutter cannot navigate panes                                                          | src/react/AffordanceHandle.tsx:281 (AffordanceHandle) |     1 |     1 | medium   |
| D16 | Auto-measured scroll layouts keep resizing their own viewport                                                           | src/react/Container.tsx:386 (StoreContainer)          |     2 |     1 | high     |
| D17 | Declarative children attach implicitly to the wrong parent in the store                                                 | src/react/Container.tsx:269 (DeclarativeContainer)    |     2 |     2 | medium   |
| D18 | Content-sized panes cannot be added to a packer unless a fallback size is given                                         | src/react/Container.tsx:517 (StoreContainer)          |     2 |     1 | medium   |
| D19 | On a frozen grid seam, scrolling counts as resize travel                                                                | src/react/AffordanceHandle.tsx:169 (AffordanceHandle) |     2 |     2 | medium   |
| D20 | Home and End move a grid span by only one cell instead of to the end                                                    | src/react/AffordanceHandle.tsx:281 (AffordanceHandle) |     2 |     2 | medium   |
| D21 | Drop insertion under raise follows DOM order, which no longer matches the visual order                                  | src/react/Container.tsx:507 (StoreContainer)          |     2 |     1 | medium   |
| D22 | Clicking a close button bubbles into click-raise, which can throw                                                       | src/react/Container.tsx:347 (StoreContainer)          |     2 |     1 | medium   |
| D23 | If hide permission changes while a hide is armed, releasing it destroys the node instead of hiding it                   | src/react/AffordanceHandle.tsx:88 (AffordanceHandle)  |     3 |     1 | high     |
| D24 | When Suspense retries a render below Provider, Provider can treat its own earlier registration as a duplicate Provider  | src/react/Provider.tsx:41 (Provider)                  |     3 |     1 | medium   |
| D25 | Chrome dispatch skips the handler registered for an empty-string kind                                                   | src/react/NodeRenderer.tsx:40 (resolveChrome)         |     3 |     1 | low      |
| D26 | A separator announces its movement axis as its physical orientation, so assistive tech reports the wrong orientation    | src/react/AffordanceHandle.tsx:387 (AffordanceHandle) |     4 |     1 | medium   |
| D27 | Hiding one pane can overwrite a concurrent size edit to an unrelated sibling                                            | src/react/AffordanceHandle.tsx:76 (AffordanceHandle)  |     4 |     2 | medium   |
| D28 | Auto-measured containers without a scroll ref drop overflow at the leading edge                                         | src/react/Container.tsx:395 (StoreContainer)          |     4 |     2 | medium   |
| D29 | A container with no chrome silently discards its overlay and affordances                                                | src/react/Container.tsx:455 (StoreContainer)          |     4 |     2 | medium   |
| D30 | Split preview options are silently dropped in CSS flow mode                                                             | src/react/Container.tsx:465 (StoreContainer)          |     4 |     1 | medium   |
| D31 | A pane hidden by a drag preview keeps its interactive controls in the tab order                                         | src/react/Container.tsx:552 (StoreContainer)          |     4 |     2 | medium   |
| D32 | Root keeps rendering the previous store after its store prop changes                                                    | src/react/NodeRenderer.tsx:88 (Root)                  |     4 |     2 | medium   |
| D33 | Flow geometry does not observe a pane that becomes visible after mount                                                  | src/react/Container.tsx:345 (StoreContainer)          |     4 |     1 | medium   |
| D34 | Chrome of a store container cannot tell from the layout context which node is the preview source                        | src/react/Container.tsx:417 (StoreContainer)          |     4 |     1 | low      |
| D35 | A declarative Container provides no layout context of its own, so its descendants read the enclosing container's layout | src/react/Container.tsx:289 (DeclarativeContainer)    |     5 |     1 | medium   |
| D36 | Pressing Enter during a pointer bury commits it before the pointer is released                                          | src/react/AffordanceHandle.tsx:294 (onKeyDown)        |     5 |     1 | medium   |
| D37 | If pointer capture fails on pointerdown, the seam can stay in drag mode for good                                        | src/react/AffordanceHandle.tsx:143 (onPointerDown)    |     5 |     1 | medium   |
| D38 | An overlay callback reads the enclosing layout instead of its own container's layout                                    | src/react/Container.tsx:457 (StoreContainer)          |     5 |     1 | medium   |
