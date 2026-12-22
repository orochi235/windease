# react.focus_2: saturation

Repeated blind reviews of the area `react.focus_2` (4 files, 1107 lines) at the frozen commit
`929f54e26b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report react.focus_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.26 |    $0.06 |     1.8 |
|   2 | codex  |        6 |   4 |        8 |   6 |   2 |       12.5 |    4.5 |    36.0% | $0.27 |    $0.07 |     1.3 |
|   3 | codex  |        6 |   2 |       10 |   6 |   2 |       16.0 |    6.0 |    28.1% | $0.31 |    $0.08 |     1.4 |
|   4 | codex  |        3 |   1 |       11 |   7 |   2 |       20.2 |    9.2 |    30.9% | $0.39 |    $0.11 |     2.1 |
|   5 | codex  |        3 |   3 |       14 |  10 |   2 |       34.0 |   20.0 |    41.3% | $0.29 |    $0.11 |     1.6 |
|   6 | codex  |        3 |   1 |       15 |  10 |   3 |       28.9 |   13.9 |    35.7% | $0.31 |    $0.12 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       15 |       28.9 |   13.9 |    35.7% |       – |
| all sources | Chao2     |         6 |       15 |        6.0 |   13.9 |    35.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                           | where                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Flow geometry stays at the start of a completed transform transition                                             | src/react/focus/useFlowGeometry.ts:178 (useFlowGeometry)       |     1 |     5 | medium   |
| D2  | Flow measurement misses visibility changes driven by custom data attributes                                      | src/react/focus/useFlowGeometry.ts:251 (useFlowGeometry)       |     1 |     4 | medium   |
| D3  | CSS-hidden flow panes are still counted as peers after a reorder                                                 | src/react/focus/useFlowGeometry.ts:114 (useFlowGeometry)       |     1 |     1 | medium   |
| D4  | CSS-hidden placed panes are reported as having unknown placement                                                 | src/react/focus/usePublishGeometry.ts:400 (usePublishGeometry) |     1 |     1 | medium   |
| D5  | Detached placed containers keep publishing geometry                                                              | src/react/focus/usePublishGeometry.ts:382 (usePublishGeometry) |     2 |     1 | medium   |
| D6  | CSS-sticky axes use the wrong origin inside a settling placed container                                          | src/react/focus/usePublishGeometry.ts:494 (usePublishGeometry) |     2 |     2 | medium   |
| D7  | Flow harvesting can overwrite another container's child geometry                                                 | src/react/focus/useFlowGeometry.ts:32 (flowPaneElements)       |     2 |     2 | medium   |
| D8  | Slotted pane attributes can change outside the geometry observers, leaving published geometry stale              | src/react/focus/usePublishGeometry.ts:290 (usePublishGeometry) |     2 |     1 | medium   |
| D9  | A visible placement wrapper masks CSS hiding the pane inside it, so the hidden pane is treated as visible        | src/react/focus/usePublishGeometry.ts:145 (scrolledSlots)      |     3 |     1 | medium   |
| D10 | Flow measurements use axis scales for pan under rotation, giving wrong geometry in a rotated container           | src/react/focus/useFlowGeometry.ts:128 (measure)               |     3 |     1 | low      |
| D11 | Flow geometry loses panes wrapped in an ordinary layout element                                                  | src/react/focus/useFlowGeometry.ts:30 (flowPaneElements)       |     4 |     1 | medium   |
| D12 | Flow geometry is not remeasured when a host attribute change moves panes without resizing them, leaving it stale | src/react/focus/useFlowGeometry.ts:250 (useFlowGeometry)       |     5 |     2 | medium   |
| D13 | A CSS transition inside a flow container's descendant shadow root leaves flow geometry stale                     | src/react/focus/useFlowGeometry.ts:178 (useFlowGeometry)       |     5 |     1 | medium   |
| D14 | A rotated sticky slot also freezes the non-sticky component of placement geometry                                | src/react/focus/placement-scroll.ts:16 (placementScroll)       |     5 |     1 | low      |
| D15 | A zero-height flow root blocks keyboard navigation into its visible overflow                                     | src/react/focus/usePublishGeometry.ts:427 (usePublishGeometry) |     6 |     1 | medium   |
