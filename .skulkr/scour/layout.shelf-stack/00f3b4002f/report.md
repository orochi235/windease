# layout.shelf-stack: saturation

Repeated blind reviews of the area `layout.shelf-stack` (6 files, 768 lines) at the frozen commit
`00f3b4002f`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (7.2%). The next defect should cost about $0.61. `skulkr scour report layout.shelf-stack` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.24 |    $0.02 |     1.6 |
|   2 | codex  |        9 |   1 |       11 |   3 |   8 |       11.3 |    0.3 |     2.5% | $0.46 |    $0.06 |     1.9 |
|   3 | codex  |        6 |   0 |       11 |   3 |   2 |       12.5 |    1.5 |     7.2% | $0.40 |    $0.10 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       11 |       12.5 |    1.5 |     7.2% |       – |
| all sources | Chao2     |         3 |       11 |        3.0 |    1.5 |     7.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                              | where                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | A hide bury can restore some panes and then throw before hiding the victim          | src/layout/seam-bury.ts:196 (commitBury)                |     1 |     3 | medium   |
| D2  | A hide bury can leave dragged sizes in place under publication throttling           | src/layout/seam-bury.ts:186 (commitBury)                |     1 |     1 | medium   |
| D3  | A hide bury can skip restoring a controlled pane whose last resize is still queued  | src/layout/seam-bury.ts:195 (commitBury)                |     1 |     1 | medium   |
| D4  | A bounded shelf rejects an item that fits turned in the current row                 | src/layout/shelf.ts:77 (shelfStrategy.layout)           |     1 |     3 | medium   |
| D5  | Split previews omit sizing hints that the committed split uses                      | src/layout/split-preview.ts:26 (splitPreviewPlacements) |     1 |     3 | medium   |
| D6  | Split previews lose the original slot's stacking level                              | src/layout/split-preview.ts:35 (splitPreviewPlacements) |     1 |     2 | medium   |
| D7  | Stacked tab bars can extend outside their reported band                             | src/layout/stack.ts:86 (stackBands)                     |     1 |     3 | medium   |
| D8  | Sparse frozen cells hide a seam through uncovered rows                              | src/layout/sticky.ts:38 (frozenBands)                   |     1 |     3 | medium   |
| D9  | A hide bury overwrites unrelated size changes made after the gesture began          | src/layout/seam-bury.ts:185 (commitBury)                |     1 |     3 | medium   |
| D10 | A one-pane split preview leaves the original target visible under the incoming pane | src/layout/split-preview.ts:36 (splitPreviewPlacements) |     1 |     2 | medium   |
| D11 | An armed seam stays armed after both of its ends become pinned                      | src/layout/seam-bury.ts:85 (trackBury)                  |     2 |     1 | low      |
