# layout.pack-page: saturation

Repeated blind reviews of the area `layout.pack-page` (10 files, 1408 lines) at the frozen commit
`ccbc0fecf1`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.28, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.3%). The next defect should cost about $0.18. `skulkr scour report layout.pack-page` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       15 |  15 |       15 |  15 |   0 |          – |      – |        – | $0.28 |    $0.02 |     2.0 |
|   2 | codex  |       21 |   9 |       24 |  12 |  12 |       27.0 |    3.0 |    11.1% | $0.58 |    $0.04 |     2.8 |
|   3 | codex  |       16 |   4 |       28 |  11 |  10 |       32.0 |    4.0 |    11.1% | $0.50 |    $0.05 |     2.7 |
|   4 | codex  |        6 |   6 |       34 |  17 |  10 |       44.8 |   10.8 |    21.1% | $0.54 |    $0.06 |     2.8 |
|   5 | codex  |        9 |   4 |       38 |  17 |  13 |       46.9 |    8.9 |    18.4% | $0.65 |    $0.07 |     3.4 |
|   6 | codex  |        9 |   3 |       41 |  16 |  15 |       48.1 |    7.1 |    15.3% | $0.62 |    $0.08 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       15 |       19.3 |    4.3 |    20.5% |       – |
| all sources | Chao2     |         6 |       41 |        6.0 |    7.1 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                          | where                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Unknown pack sort names can throw during layout                                                                                 | src/layout/pack.ts:57 (sortKeys)                                          |     1 |     3 | low      |
| D2  | Reordering the sole child on the last assigned page targets the previous page                                                   | src/layout/page.ts:115 (shownWithSource)                                  |     1 |     2 | medium   |
| D3  | Assigned drop acceptance scales with empty page count on every pointermove                                                      | src/layout/page.ts:116 (shownWithSource)                                  |     1 |     3 | medium   |
| D4  | Flowed packing can place later cards on earlier pages                                                                           | src/layout/page.ts:146 (paginate)                                         |     1 |     1 | medium   |
| D5  | Flowed layout retains every page's copy of the remaining overflow list                                                          | src/layout/page.ts:160 (paginate)                                         |     1 |     2 | medium   |
| D6  | A nested page switcher switches the outer page                                                                                  | src/layout/page.ts:391 (reduce)                                           |     1 |     3 | medium   |
| D7  | Assigned page forwards drop preview points in the wrong coordinate frame                                                        | src/layout/page.ts:193 (paginate)                                         |     1 |     3 | medium   |
| D8  | The top page bar is omitted from vertical sticky insets                                                                         | src/layout/page.ts:365 (compose)                                          |     1 |     3 | medium   |
| D9  | Inner landing hooks receive the page assignments from before the move                                                           | src/layout/page.ts:421 (land)                                             |     1 |     3 | medium   |
| D10 | Legacy layout items lose their explicit size in repel                                                                           | src/layout/item-place.ts:7 (itemSize)                                     |     1 |     3 | medium   |
| D11 | An empty measurement hides cards that have a usable preferred size                                                              | src/layout/pack.ts:24 (packSize)                                          |     1 |     2 | medium   |
| D12 | Repel searches every candidate even for cards already clear at their requested spots                                            | src/layout/repel.ts:90 (layout)                                           |     1 |     3 | medium   |
| D13 | Dragging a tracked grid seam inside a page writes the config at the wrong level                                                 | src/layout/page.ts:306 (pageStrategy)                                     |     1 |     2 | medium   |
| D14 | Floating into a short page subtracts more than the actual bar height                                                            | src/layout/page.ts:229 (pageFloat)                                        |     1 |     2 | low      |
| D15 | A malformed nested config makes diagnostics say active flat keys are ignored                                                    | src/layout/inner-config.ts:33 (compositeSpec)                             |     1 |     2 | low      |
| D16 | Pocketing can add a rotation channel to justified layouts                                                                       | src/layout/pack.ts:294 (packPocketPass)                                   |     2 |     1 | low      |
| D17 | Shared pane caps are settled before sibling floors change the available space                                                   | src/layout/resize.ts:100 (clampExplicitSizes)                             |     2 |     1 | medium   |
| D18 | A batch arrival can keep an empty desktop selected because it uses page numbers from the source                                 | src/layout/page.ts:293 (landOnShownPage)                                  |     2 |     2 | medium   |
| D19 | Flowed grid previews keep cells that the committed reorder clears                                                               | src/layout/page.ts:139 (paginate)                                         |     2 |     1 | medium   |
| D20 | Flowed page results drop the preview acceptance flag                                                                            | src/layout/page.ts:368 (compose)                                          |     2 |     1 | medium   |
| D21 | Page wrappers drop the pointer before running the inner layout                                                                  | src/layout/page.ts:335 (compose)                                          |     2 |     2 | medium   |
| D22 | Preview insertion disagrees with store insertion for clamped or omitted indices                                                 | src/layout/preview-items.ts:19 (withPreviewItem)                          |     2 |     1 | low      |
| D23 | Wrapping a strategy suppresses its config conflict diagnostics                                                                  | src/layout/inner-config.ts:31 (compositeSpec)                             |     2 |     2 | low      |
| D24 | A justified pocket can spill outside a bin configured to withhold leftovers                                                     | src/layout/pack.ts:291 (packPocketPass)                                   |     2 |     2 | medium   |
| D25 | Same-page cell hit testing moves the dragged item before measuring the grid, so the cell is resolved against a reordered layout | src/layout/page.ts:119 (shownWithSource), src/layout/page.ts:449 (cellAt) |     3 |     1 | medium   |
| D26 | Page-wrapped strips lose their hidden-pane reveal handles                                                                       | src/layout/page.ts:335 (compose)                                          |     3 |     1 | medium   |
| D27 | Floating uses the stored page, which may differ from the page shown                                                             | src/layout/page.ts:236 (pageFloat)                                        |     3 |     1 | medium   |
| D28 | Assigned slow previews forward a global insert index into page-local items                                                      | src/layout/page.ts:193 (paginate)                                         |     3 |     1 | medium   |
| D29 | When a nested config is present, conflicts are still reported between flat options that are ignored                             | src/layout/inner-config.ts:63 (compositeSpec)                             |     4 |     2 | low      |
| D30 | During a preview, the page an incoming child came from can change which page is shown                                           | src/layout/page.ts:204 (paginate)                                         |     4 |     3 | medium   |
| D31 | A capped weighted row leaves room unused while an uncapped pane could still grow                                                | src/layout/resize.ts:229 (shareLeftover)                                  |     4 |     2 | medium   |
| D32 | A later sorted item can push earlier items onto separate pages even though they fit together                                    | src/layout/page.ts:171 (paginate)                                         |     4 |     3 | medium   |
| D33 | Cell hit testing ignores the page switcher offset, so drops land under the switcher instead of in the page body                 | src/layout/page.ts:530 (cellAt)                                           |     4 |     1 | low      |
| D34 | A top page bar does not shift a wrapped stack's tab geometry, so the tabs stay at the old origin                                | src/layout/page.ts:429 (compose)                                          |     4 |     2 | medium   |
| D35 | Decimal shares can make a strip overflow a width its floors allow                                                               | src/layout/resize.ts:229 (shareLeftover)                                  |     5 |     1 | medium   |
| D36 | Flowed pages resize their grid using geometry different from the rendered grid                                                  | src/layout/page.ts:367 (pageStrategy)                                     |     5 |     2 | medium   |
| D37 | The pocket search can take cubic time on ordinary mixed-size layouts                                                            | src/layout/pack.ts:266 (packPocketPass)                                   |     5 |     1 | medium   |
| D38 | A second inner config patch in one affordance can undo the first                                                                | src/layout/inner-config.ts:37 (innerConfigPatch)                          |     5 |     2 | medium   |
| D39 | Desktop config validation rejects the legacy overflow mode that the packer still handles correctly                              | src/layout/inner-config.ts:60 (compositeSpec)                             |     6 |     1 | low      |
| D40 | A small drift limit does not narrow repel's search, so it still scans the whole unrestricted candidate grid                     | src/layout/repel.ts:98 (layout)                                           |     6 |     1 | low      |
| D41 | Flowed grid previews draw live resize handles on panes the preview has displaced                                                | src/layout/page.ts:190 (paginate)                                         |     6 |     1 | low      |
