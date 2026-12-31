# tear: saturation

Repeated blind reviews of the area `tear` (7 files, 928 lines) at the frozen commit
`0d35f277ae`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: D35 has been found 6 times, so it goes to a spot fix first. The next defect should cost about $0.40. `skulkr ledger report tear` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.28 |    $0.09 |     1.9 |
|   2 | codex  |        3 |   3 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.40 |    $0.11 |     2.4 |
|   3 | codex  |        6 |   4 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $0.29 |    $0.11 |     1.4 |
|   4 | codex  |        5 |   3 |       12 |   9 |   2 |       27.2 |   15.2 |    49.0% | $0.32 |    $0.11 |     1.6 |
|   5 | codex  |        5 |   2 |       14 |   9 |   4 |       22.1 |    8.1 |    35.1% | $0.33 |    $0.12 |     1.9 |
|   6 | codex  |        3 |   0 |       14 |   8 |   4 |       20.7 |    6.7 |    27.8% | $0.38 |    $0.14 |     2.3 |
|   7 | codex  |        6 |   5 |       19 |  13 |   4 |       37.1 |   18.1 |    40.7% | $0.46 |    $0.13 |     2.6 |
|   8 | codex  |        5 |   3 |       22 |  14 |   6 |       36.3 |   14.3 |    36.7% | $0.50 |    $0.13 |     2.9 |
|   9 | codex  |        3 |   1 |       23 |  14 |   6 |       37.5 |   14.5 |    34.2% | $0.43 |    $0.15 |     2.2 |
|  10 | codex  |        6 |   2 |       25 |  15 |   5 |       45.3 |   20.3 |    32.5% | $0.69 |    $0.16 |     3.9 |
|  11 | codex  |        6 |   1 |       26 |  15 |   5 |       46.5 |   20.5 |    28.7% | $0.60 |    $0.18 |     3.5 |
|  12 | codex  |        6 |   4 |       30 |  18 |   6 |       54.8 |   24.8 |    30.3% | $0.55 |    $0.17 |     3.4 |
|  13 | codex  |        5 |   5 |       35 |  23 |   6 |       75.7 |   40.7 |    36.1% | $0.56 |    $0.17 |     3.9 |
|  14 | codex  |        4 |   0 |       35 |  19 |  10 |       51.8 |   16.8 |    27.0% | $0.49 |    $0.18 |     4.4 |
|  15 | codex  |        5 |   3 |       38 |  22 |   8 |       66.2 |   28.2 |    29.9% | $0.52 |    $0.18 |     4.4 |
|  16 | codex  |        4 |   2 |       40 |  24 |   8 |       73.8 |   33.8 |    31.1% | $0.70 |    $0.19 |     5.5 |
|  17 | codex  |        4 |   0 |       40 |  23 |   8 |       71.1 |   31.1 |    28.3% | $0.42 |    $0.20 |     2.2 |
|  18 | codex  |        3 |   1 |       41 |  23 |   9 |       68.8 |   27.8 |    27.1% | $0.49 |    $0.21 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       11 |       14.5 |    3.5 |    16.1% |       – |
| all sources | Chao2     |        18 |       41 |       18.0 |   27.8 |    27.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                          | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|------------------------------------------------|------:|------:|----------|
| D1  | A floating view can override the active nonfloating host during a wrap                                       | src/tear/hosts.ts:158 (floatContext)           |     1 |     5 | medium   |
| D2  | Wrapping loses a state-backed floating slot when the hook omits release                                      | src/tear/wrap.ts:86 (placeFloatSlot)           |     1 |     1 | medium   |
| D3  | Refloating a zoomed desktop window carries its temporary zoom dimensions                                     | src/tear/float.ts:214 (evaluateFloatPlacement) |     1 |     1 | medium   |
| D4  | Docking a zoomed window keeps the desktop's maximized extent as the tab's fixed size                         | src/tear/metadata.ts:35 (dockPlacementFor)     |     2 |     1 | medium   |
| D5  | An unsized refloat can leave a strategy-owned size on the docked tab                                         | src/tear/metadata.ts:17 (floatWrittenKeys)     |     2 |     2 | medium   |
| D6  | Float slot replacement can use a stale pane size after a desktop resize                                      | src/tear/wrap.ts:27 (wrapSize)                 |     2 |     3 | medium   |
| D7  | Sized floating bypasses the pane's resize lock when it has no fixed size                                     | src/tear/float.ts:114 (floatNode)              |     3 |     2 | medium   |
| D8  | Moving out of a flowed pager deletes the pane's retained page assignment                                     | src/tear/metadata.ts:18 (floatWrittenKeys)     |     3 |     2 | low      |
| D9  | Float placement can mix two hosts' layout inputs                                                             | src/tear/float.ts:140 (floatResidents)         |     3 |     1 | low      |
| D10 | Headless desktop wrapping leaves float metadata on the children that become tabs                             | src/tear/hosts.ts:167 (floatContext)           |     3 |     1 | medium   |
| D11 | A mounted but unmeasured host masks the caller's resident measurements when placing a float                  | src/tear/float.ts:149 (floatResidents)         |     4 |     1 | medium   |
| D12 | A headless viewport vanishes when an unmeasured host mounts                                                  | src/tear/hosts.ts:143 (floatViewport)          |     4 |     2 | low      |
| D13 | Wrapping a hidden pane can discard its state-backed floating position                                        | src/tear/wrap.ts:89 (placeFloatSlot)           |     4 |     1 | low      |
| D14 | A tear can take its dimensions from a different view of the stack                                            | src/tear/hosts.ts:62 (drawnPlacements)         |     5 |     1 | medium   |
| D15 | A sized re-float saves the previous hook's temporary size as the tab's own                                   | src/tear/float.ts:214 (evaluateFloatPlacement) |     5 |     2 | medium   |
| D16 | A tear can write the old strategy's state into its replacement                                               | src/tear/float.ts:117 (floatNode)              |     7 |     3 | medium   |
| D17 | An unsized transfer into Warp uses the zoomed size to position an unzoomed pane                              | src/tear/float.ts:204 (evaluateFloatPlacement) |     7 |     5 | medium   |
| D18 | Wrapping a floating pane can change the width of its slot                                                    | src/tear/wrap.ts:27 (wrapSize)                 |     7 |     5 | medium   |
| D19 | Pruning a source can discard a caller-supplied incoming measurement                                          | src/tear/hosts.ts:114 (holdMeasured)           |     7 |     1 | medium   |
| D20 | Docking out of a wrapped desktop leaves the zoom size on the tab                                             | src/tear/metadata.ts:37 (dockPlacementFor)     |     7 |     5 | medium   |
| D21 | A dock that restores only preferred size bypasses the pane's resize lock                                     | src/tear/dock.ts:57 (prepareDock)              |     8 |     1 | medium   |
| D22 | A second drag discards the measurement preference of a drag that is still active                             | src/tear/hosts.ts:79 (preferDragMeasurements)  |     8 |     2 | low      |
| D23 | Programmatic docking cannot put a floating pane back into the stack in its own container                     | src/tear/dock.ts:46 (prepareDock)              |     8 |     1 | medium   |
| D24 | Docking can seed float state with measurements from a host that has never drawn the container                | src/tear/hosts.ts:32 (containerStateFor)       |     9 |     2 | low      |
| D25 | Headless float transfers leave other panes attached to a departed snap target                                | src/tear/departure.ts:21 (prepareRelease)      |    10 |     1 | medium   |
| D26 | Wrapping an authored desktop icon erases its stored window coordinates                                       | src/tear/wrap.ts:184 (wrapDock)                |    10 |     1 | medium   |
| D27 | Slot replacement discards the result of a float hook that returns only a placement                           | src/tear/wrap.ts:108 (placeFloatSlot)          |    11 |     1 | medium   |
| D28 | Refloating a zoomed window out of a desktop inside a layout wrapper carries its desktop zoom size along      | src/tear/float.ts:224 (evaluateFloatPlacement) |    12 |     1 | medium   |
| D29 | A float hook can erase a fixed size it never wrote                                                           | src/tear/metadata.ts:18 (floatWrittenKeys)     |    12 |     1 | medium   |
| D30 | Mounting a host before its first measurement hides usable headless measurements during a tear                | src/tear/hosts.ts:95 (measuredSize)            |    12 |     1 | medium   |
| D31 | Stacking onto a zoomed desktop window makes the wrapper stay large after unzooming                           | src/tear/wrap.ts:153 (prepareFloatSlot)        |    12 |     1 | medium   |
| D32 | A float transfer sizes and positions the incoming pane using the source's temporary placement                | src/tear/float.ts:204 (evaluateFloatPlacement) |    13 |     5 | medium   |
| D33 | An explicit tear size discards the fixed size returned by the destination hook                               | src/tear/float.ts:257 (evaluateFloatPlacement) |    13 |     2 | medium   |
| D34 | An explicit tiled flag makes a same-parent dock select an existing tab as a new arrival                      | src/tear/dock.ts:51 (docksInPlace)             |    13 |     1 | low      |
| D35 | Preserving a wrapper's floating slot drops the pointer used to draw it                                       | src/tear/wrap.ts:122 (placeFloatSlot)          |    13 |     6 | medium   |
| D36 | Transfers lose a captured measurement when the source stays mounted                                          | src/tear/hosts.ts:134 (holdMeasured)           |    13 |     3 | medium   |
| D37 | Docking within a paged stack moves the tab to page zero                                                      | src/tear/dock.ts:81 (prepareDock)              |    15 |     2 | medium   |
| D38 | Imperative docking strips authored icon coordinates that drag docking preserves                              | src/tear/metadata.ts:71 (dockPlacementFor)     |    15 |     1 | medium   |
| D39 | Imperative docking can leave a window floating over the stack                                                | src/tear/dock.ts:51 (docksInPlace)             |    15 |     2 | medium   |
| D40 | A promotion hook can redirect a tear before float placement, so the placement is written to the wrong parent | src/tear/float.ts:111 (floatNode)              |    16 |     1 | medium   |
| D41 | A hosted departure can apply the same float cleanup twice                                                    | src/tear/departure.ts:32 (prepareRelease)      |    16 |     1 | low      |
| D42 | Headless wrapping can copy a float placement that only works for the old child ID                            | src/tear/wrap.ts:100 (placeFloatSlot)          |    18 |     1 | medium   |
