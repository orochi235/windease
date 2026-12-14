# layout_3: saturation

Repeated blind reviews of the area `layout_3` (1 file, 114 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). No new defect is expected. `skulkr scour report layout_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.37 |    $0.37 |     0.8 |
|   2 | codex  |        1 |   0 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.30 |    $0.33 |     0.7 |
|   3 | codex  |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.37 |    $0.51 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        2 |        2.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         6 |        2 |        3.0 |    0.0 |     0.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                | where                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------|---------------------------------------|------:|------:|----------|
| D1  | Resize reach scans every cell of the configured capacity in a sparse grid, not just the occupied ones | src/layout/grid-room.ts:38 (gridRoom) |     2 |     2 | medium   |
| D2  | Grid resize builds a full height table for every pane even when the resize reach stops after one row  | src/layout/grid-room.ts:31 (gridRoom) |     1 |     1 | medium   |
