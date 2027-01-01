# react.container-element: saturation

Repeated blind reviews of the area `react.container-element` (5 files, 1114 lines) at the frozen commit
`eeb63caf6e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.43, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr ledger report react.container-element` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.38 |    $0.06 |     2.2 |
|   2 | codex  |        4 |   0 |        6 |   2 |   4 |        6.3 |    0.3 |     4.0% | $0.44 |    $0.14 |     2.9 |
|   3 | codex  |        5 |   1 |        7 |   3 |   0 |        9.0 |    2.0 |    13.3% | $0.49 |    $0.19 |     3.0 |
|   4 | codex  |        3 |   1 |        8 |   4 |   0 |       12.5 |    4.5 |    18.2% | $0.42 |    $0.22 |     2.7 |
|   5 | codex  |        5 |   2 |       10 |   5 |   1 |       14.0 |    4.0 |    19.8% | $0.53 |    $0.23 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        86 |       26 |       32.0 |    6.0 |    21.5% |       – |
| all sources | Chao2     |        86 |       26 |        5.0 |    6.0 |    21.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                    | where                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | An undefined authored margin erases the generated overflow margin                         | src/react/container/store.tsx:267 (StoreContainer)                 |     – |     0 | medium   |
| D2  | A mounted container can lose its viewport when its optional scroller is detached          | src/react/container/store.tsx:121 (StoreContainer)                 |     – |     0 | medium   |
| D3  | The custom-affordance prop guide omits the resize lifecycle callback                      | src/react/container/props.ts:158 (StoreContainerProps)             |     – |     0 | low      |
| D4  | A fitted container loses its scale when its style supplies a transform                    | src/react/container/store.tsx:264 (StoreContainer)                 |     – |     0 | medium   |
| D5  | A null scrollRef can make the container measure its own overflow as viewport space        | src/react/container/store.tsx:254 (StoreContainer)                 |     – |     0 | medium   |
| D6  | Panes rendered in a chrome-free overlay are omitted from placed drop hit-testing          | src/react/container/store.tsx:191 (readRenderedBaseLayout)         |     – |     0 | medium   |
| D7  | A fitted container resolves class-directed logical margins on the wrong element           | src/react/container/store.tsx:255 (StoreContainer)                 |     – |     0 | low      |
| D8  | Keyboard rearrangement bypasses controlled order when there is no DragProvider            | src/react/container/store.tsx:210 (StoreContainer)                 |     – |     0 | medium   |
| D9  | A fitted Container still takes up space when styled with display none                     | src/react/container/store.tsx:278 (StoreContainer)                 |     – |     0 | medium   |
| D10 | Element split previews disappear in an overlay-painted placed Container                   | src/react/container/store.tsx:483 (StoreContainer)                 |     – |     0 | medium   |
| D11 | An undrawn sticky pane clips a visible container's seam                                   | src/react/container/store.tsx:574 (StoreContainer)                 |     – |     0 | medium   |
| D12 | The tab-stop prop documents a narrower scope than it implements                           | src/react/container/props.ts:190 (StoreContainerProps)             |     – |     0 | low      |
| D13 | Hiding a fitted container through its class leaves a blank frame in the layout            | src/react/container/store.tsx:306 (StoreContainer)                 |     – |     0 | medium   |
| D14 | A split preview makes undrawn overlay panes eligible drop targets                         | src/react/container/store.tsx:206 (readRenderedBaseLayout)         |     – |     0 | medium   |
| D15 | Placed overlay panes lose the geometry used for arrow-key navigation                      | src/react/container/store.tsx:192 (StoreContainer)                 |     – |     0 | medium   |
| D16 | A store container can measure an old pane as its replacement                              | src/react/container/store.tsx:543 (StoreContainer)                 |     – |     0 | medium   |
| D17 | A declarative Container drops the CSS order owned by its enclosing preset                 | src/react/container/declarative.tsx:93 (DeclarativeStoreContainer) |     1 |     4 | medium   |
| D18 | A standalone declarative Container cannot receive drops into its own box                  | src/react/container/declarative.tsx:57 (DeclarativeStoreContainer) |     1 |     1 | medium   |
| D19 | A same-node declarative wrapper hides its panes from the enclosing preset's drop resolver | src/react/container/declarative.tsx:50 (declarativeBox)            |     1 |     5 | medium   |
| D20 | A flow split shade paints behind a pane drawn by the overlay                              | src/react/container/store.tsx:497 (StoreContainer)                 |     1 |     4 | medium   |
| D21 | Flow split hit-testing can select a boxless pane whose shade has zero area                | src/react/container/flow.tsx:40 (FlowSplitPreview)                 |     1 |     3 | medium   |
| D22 | A placed split shade ignores the overlay pane's actual paint layer                        | src/react/container/store.tsx:666 (StoreContainer)                 |     1 |     1 | medium   |
| D23 | A matching ParentScope keeps a declarative Container from collecting its children         | src/react/container/declarative.tsx:70 (DeclarativeStoreContainer) |     3 |     1 | medium   |
| D24 | A placement preview can remove an overlay pane from the baseline drop hit-test            | src/react/container/store.tsx:246 (readRenderedBaseLayout)         |     4 |     2 | medium   |
| D25 | Declarative viewport documentation promises automatic measurement                         | src/react/container/props.ts:27 (ContainerBoxProps)                |     5 |     1 | low      |
| D26 | Overlay-only affordances can control panes the overlay omits                              | src/react/container/store.tsx:641 (StoreContainer)                 |     5 |     1 | medium   |
