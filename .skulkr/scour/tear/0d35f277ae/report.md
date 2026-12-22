# tear: saturation

Repeated blind reviews of the area `tear` (7 files, 928 lines) at the frozen commit
`0d35f277ae`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report tear` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.28 |    $0.09 |     1.9 |
|   2 | codex  |        3 |   3 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.40 |    $0.11 |     2.4 |
|   3 | codex  |        6 |   4 |       10 |   8 |   2 |       20.7 |   10.7 |    53.3% | $0.29 |    $0.10 |     1.4 |
|   4 | codex  |        5 |   3 |       13 |  10 |   2 |       31.8 |   18.8 |    51.9% | $0.32 |    $0.10 |     1.6 |
|   5 | codex  |        5 |   2 |       15 |  10 |   4 |       25.0 |   10.0 |    37.9% | $0.33 |    $0.11 |     1.9 |
|   6 | codex  |        3 |   0 |       15 |   9 |   4 |       23.4 |    8.4 |    30.6% | $0.38 |    $0.13 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       15 |       23.4 |    8.4 |    30.6% |       – |
| all sources | Chao2     |         6 |       15 |        6.0 |    8.4 |    30.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                      | where                                          | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------|------------------------------------------------|------:|------:|----------|
| D1  | A floating view can override the active nonfloating host during a wrap                      | src/tear/hosts.ts:158 (floatContext)           |     1 |     5 | medium   |
| D2  | Wrapping loses a state-backed floating slot when the hook omits release                     | src/tear/wrap.ts:86 (placeFloatSlot)           |     1 |     1 | medium   |
| D3  | Refloating a zoomed desktop window carries its temporary zoom dimensions                    | src/tear/float.ts:214 (evaluateFloatPlacement) |     1 |     1 | medium   |
| D4  | Docking a zoomed window keeps the desktop's maximized extent as the tab's fixed size        | src/tear/metadata.ts:35 (dockPlacementFor)     |     2 |     1 | medium   |
| D5  | An unsized refloat can leave a strategy-owned size on the docked tab                        | src/tear/metadata.ts:17 (floatWrittenKeys)     |     2 |     2 | medium   |
| D6  | Float slot replacement can use a stale pane size after a desktop resize                     | src/tear/wrap.ts:27 (wrapSize)                 |     2 |     3 | medium   |
| D7  | Sized floating bypasses the pane's resize lock when it has no fixed size                    | src/tear/float.ts:114 (floatNode)              |     3 |     2 | medium   |
| D8  | Moving out of a flowed pager deletes the pane's retained page assignment                    | src/tear/metadata.ts:18 (floatWrittenKeys)     |     3 |     1 | low      |
| D9  | Float placement can mix two hosts' layout inputs                                            | src/tear/float.ts:140 (floatResidents)         |     3 |     1 | low      |
| D10 | Headless desktop wrapping leaves float metadata on the children that become tabs            | src/tear/hosts.ts:167 (floatContext)           |     3 |     1 | medium   |
| D11 | A mounted but unmeasured host masks the caller's resident measurements when placing a float | src/tear/float.ts:149 (floatResidents)         |     4 |     1 | medium   |
| D12 | A headless viewport vanishes when an unmeasured host mounts                                 | src/tear/hosts.ts:143 (floatViewport)          |     4 |     2 | low      |
| D13 | Wrapping a hidden pane can discard its state-backed floating position                       | src/tear/wrap.ts:89 (placeFloatSlot)           |     4 |     1 | low      |
| D14 | A tear can take its dimensions from a different view of the stack                           | src/tear/hosts.ts:62 (drawnPlacements)         |     5 |     1 | medium   |
| D15 | A sized re-float saves the previous hook's temporary size as the tab's own                  | src/tear/float.ts:214 (evaluateFloatPlacement) |     5 |     2 | medium   |
