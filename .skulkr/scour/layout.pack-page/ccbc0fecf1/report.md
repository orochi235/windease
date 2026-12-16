# layout.pack-page: saturation

Repeated blind reviews of the area `layout.pack-page` (11 files, 1408 lines) at the frozen commit
`ccbc0fecf1`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D76 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report layout.pack-page` rewrites this file from the ledger.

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
|   5 | codex  |        9 |   4 |       38 |  18 |  13 |       48.0 |   10.0 |    20.3% | $0.65 |    $0.07 |     3.4 |
|   6 | codex  |        9 |   3 |       41 |  17 |  15 |       49.0 |    8.0 |    17.0% | $0.62 |    $0.08 |     3.1 |
|   7 | codex  |        8 |   6 |       47 |  23 |  15 |       62.1 |   15.1 |    23.6% | $0.58 |    $0.08 |     3.6 |
|   8 | codex  |       10 |   6 |       53 |  27 |  17 |       71.8 |   18.8 |    26.0% | $0.70 |    $0.08 |     4.2 |
|   9 | codex  |        7 |   2 |       55 |  27 |  18 |       73.0 |   18.0 |    24.9% | $0.50 |    $0.09 |     2.7 |
|  10 | codex  |        6 |   5 |       60 |  31 |  19 |       82.8 |   22.8 |    27.6% | $0.58 |    $0.09 |     3.5 |
|  11 | codex  |        5 |   2 |       62 |  31 |  21 |       82.8 |   20.8 |    26.5% | $0.53 |    $0.10 |     3.3 |
|  12 | codex  |        5 |   1 |       63 |  31 |  20 |       85.0 |   22.0 |    25.9% | $0.50 |    $0.10 |     3.0 |
|  13 | codex  |        6 |   2 |       65 |  32 |  20 |       88.6 |   23.6 |    25.9% | $0.64 |    $0.11 |     3.7 |
|  14 | codex  |        8 |   3 |       68 |  33 |  22 |       91.0 |   23.0 |    25.4% | $0.56 |    $0.11 |     3.5 |
|  15 | codex  |        4 |   1 |       69 |  34 |  21 |       94.7 |   25.7 |    26.0% | $0.59 |    $0.12 |     3.5 |
|  16 | codex  |        7 |   4 |       73 |  38 |  21 |      105.2 |   32.2 |    28.3% | $0.58 |    $0.12 |     3.3 |
|  17 | codex  |        7 |   7 |       80 |  45 |  21 |      125.4 |   45.4 |    32.2% | $0.66 |    $0.12 |     4.4 |
|  18 | codex  |        6 |   4 |       84 |  47 |  23 |      129.4 |   45.4 |    32.2% | $0.45 |    $0.12 |     2.5 |
|  19 | codex  |        8 |   4 |       88 |  49 |  23 |      137.4 |   49.4 |    31.9% | $0.83 |    $0.12 |     4.7 |
|  20 | codex  |        6 |   0 |       88 |  46 |  25 |      128.2 |   40.2 |    28.6% | $0.60 |    $0.13 |     3.6 |
|  21 | codex  |        7 |   2 |       90 |  46 |  25 |      130.3 |   40.3 |    27.4% | $0.53 |    $0.13 |     3.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       23.4 |    6.4 |    18.8% |       – |
| all sources | Chao2     |        21 |       90 |       21.0 |   40.3 |    27.4% |       – |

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
| D12 | Repel searches every candidate even for cards already clear at their requested spots                                            | src/layout/repel.ts:90 (layout)                                           |     1 |     2 | medium   |
| D13 | Dragging a tracked grid seam inside a page writes the config at the wrong level                                                 | src/layout/page.ts:306 (pageStrategy)                                     |     1 |     2 | medium   |
| D14 | Floating into a short page subtracts more than the actual bar height                                                            | src/layout/page.ts:229 (pageFloat)                                        |     1 |     2 | low      |
| D15 | A malformed nested config makes diagnostics say active flat keys are ignored                                                    | src/layout/inner-config.ts:33 (compositeSpec)                             |     1 |     2 | low      |
| D16 | Pocketing can add a rotation channel to justified layouts                                                                       | src/layout/pack.ts:294 (packPocketPass)                                   |     2 |     1 | low      |
| D17 | Shared pane caps are settled before sibling floors change the available space                                                   | src/layout/resize.ts:100 (clampExplicitSizes)                             |     2 |     1 | medium   |
| D18 | A batch arrival can keep an empty desktop selected because it uses page numbers from the source                                 | src/layout/page.ts:293 (landOnShownPage)                                  |     2 |     1 | medium   |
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
| D39 | Desktop config validation rejects the legacy overflow mode that the packer still handles correctly                              | src/layout/inner-config.ts:60 (compositeSpec)                             |     6 |     5 | low      |
| D40 | A small drift limit does not narrow repel's search, so it still scans the whole unrestricted candidate grid                     | src/layout/repel.ts:98 (layout)                                           |     6 |     1 | low      |
| D41 | Flowed grid previews draw live resize handles on panes the preview has displaced                                                | src/layout/page.ts:190 (paginate)                                         |     6 |     1 | low      |
| D42 | Flowed pagination reruns the inner layout on nearly every suffix prefix, which wastes work                                      | src/layout/page.ts:179 (paginate)                                         |     7 |     3 | high     |
| D43 | A top page bar moves the desktop content down but leaves stale leading overflow                                                 | src/layout/page.ts:487 (compose)                                          |     7 |     2 | medium   |
| D44 | A full assigned grid accepts or rejects an incoming preview depending on which layout entry point runs                          | src/layout/page.ts:439 (compose)                                          |     7 |     1 | medium   |
| D45 | Nested composites report the same config conflict twice                                                                         | src/layout/inner-config.ts:70 (compositeSpec)                             |     7 |     1 | low      |
| D46 | Repel can leave windows overlapping when the drift is exactly at the limit                                                      | src/layout/repel.ts:95 (repelStrategy.layout)                             |     7 |     2 | low      |
| D47 | A desktop window can be laid out over the page-switch buttons and cover them                                                    | src/layout/page.ts:271 (switchers)                                        |     7 |     1 | medium   |
| D48 | Bounded justified layout can return an empty page even though the photos fit                                                    | src/layout/justified.ts:157 (justifiedStrategy.layout)                    |     8 |     1 | medium   |
| D49 | Moving the only floating window on a page sends it to an earlier page                                                           | src/layout/page.ts:298 (pageFloat)                                        |     8 |     1 | medium   |
| D50 | A top page bar shifts bottom-sticky geometry twice                                                                              | src/layout/page.ts:258 (shiftInset)                                       |     8 |     2 | medium   |
| D51 | Flowed pages skip the wrapped strategy's own preview and silently use a generic one                                             | src/layout/page.ts:209 (paginate)                                         |     8 |     1 | low      |
| D52 | The packing documentation wrongly says sorting keeps the same set of items fitting                                              | src/layout/pack.ts:82 (packQueue)                                         |     8 |     1 | low      |
| D53 | Composite config checking rejects a working flat inner option whose key the outer options also use                              | src/layout/inner-config.ts:67 (compositeSpec)                             |     8 |     3 | low      |
| D54 | A zero content measurement makes a sized desktop or repel item disappear                                                        | src/layout/item-place.ts:17 (itemSize)                                    |     9 |     1 | medium   |
| D55 | Assigned-page arrivals run the inner layout after the move has already changed the store                                        | src/layout/page.ts:371 (landOnShownPage)                                  |     9 |     1 | medium   |
| D56 | A truncated justified gallery loses its ragged last-row rule                                                                    | src/layout/justified.ts:206 (layout)                                      |    10 |     3 | low      |
| D57 | Nested assigned pagers overwrite the outer page's assignment when a child arrives                                               | src/layout/page.ts:604 (land)                                             |    10 |     1 | medium   |
| D58 | The bottom page bar creates overflow inside the viewport                                                                        | src/layout/page.ts:522 (compose)                                          |    10 |     4 | medium   |
| D59 | A same-parent reorder can preview a page change that the commit never makes                                                     | src/layout/page.ts:241 (paginate)                                         |    10 |     2 | medium   |
| D60 | An inner wrapper's config suppresses warnings that flat options are ignored                                                     | src/layout/inner-config.ts:65 (compositeSpec)                             |    10 |     1 | low      |
| D61 | Insert previews displace siblings whose childOrder slots are pinned, unlike the committed insert                                | src/layout/preview-items.ts:22 (withPreviewItem)                          |    11 |     2 | medium   |
| D62 | Focus succession can select a tile that sits on a withheld flowed page                                                          | src/layout/page.ts:549 (pageStrategy.shownChildren)                       |    11 |     1 | medium   |
| D63 | Checking whether an assigned page accepts a drop changes the child order the drop would produce                                 | src/layout/page.ts:146 (shownWithSource)                                  |    12 |     1 | medium   |
| D64 | Bounded justified rows ignore the height band even when every item could fit inside it                                          | src/layout/justified.ts:35 (fittingRows)                                  |    13 |     2 | medium   |
| D65 | A flowed page skips the wrapped strategy's arrival hook when its host has no viewport yet                                       | src/layout/page.ts:413 (pageStrategy)                                     |    13 |     1 | low      |
| D66 | Pocketing into an empty bin drops the rotation channel from the result                                                          | src/layout/pack.ts:259 (packPocketPass)                                   |    14 |     1 | low      |
| D67 | Flowed pagination loses its bin constraint when the wrapper config is explicitly nested                                         | src/layout/page.ts:66 (innerOptions)                                      |    14 |     1 | medium   |
| D68 | A top page bar adds its full height to a vertical grid resize                                                                   | src/layout/page.ts:423 (pageStrategy)                                     |    14 |     1 | medium   |
| D69 | Flowed previews accept or reject the same drop depending on which page is shown                                                 | src/layout/page.ts:466 (compose)                                          |    15 |     1 | medium   |
| D70 | Flowed page focus visibility drops children whose size comes from live measurement                                              | src/layout/page.ts:602 (shownChildren)                                    |    16 |     1 | medium   |
| D71 | When a wrapper sits between two pagers, the inner assigned pager overwrites an arriving child's outer page assignment           | src/layout/page.ts:79 (nestedPageOptions)                                 |    16 |     1 | medium   |
| D72 | After a page switch, cell targeting writes the drop coordinates into the old page                                               | src/layout/page.ts:690 (cellAt)                                           |    16 |     1 | medium   |
| D73 | The paged grid's cell hit test drops the container's cell drop options                                                          | src/layout/page.ts:692 (cellAt)                                           |    16 |     1 | medium   |
| D74 | Assigned-page reorder checks can count the dragged child on a different page than the one it occupies                           | src/layout/page.ts:212 (shownWithSource)                                  |    17 |     4 | medium   |
| D75 | A flowed pager overrides the desktop strategy's own clip setting                                                                | src/layout/page.ts:76 (boundedOptions)                                    |    17 |     3 | medium   |
| D76 | Paging marks tiled children as floating when they dock into a stack                                                             | src/layout/page.ts:409 (pageFloat)                                        |    17 |     5 | medium   |
| D77 | An assigned pager reports children withheld on other pages as visible to focus projection                                       | src/layout/page.ts:667 (pageStrategy.shownChildren)                       |    17 |     2 | medium   |
| D78 | Flowed pagination can stall on a large justified gallery                                                                        | src/layout/page.ts:268 (paginate)                                         |    17 |     1 | medium   |
| D79 | Bounded justified layout shrinks rows more than it needs to for them to fit                                                     | src/layout/justified.ts:57 (fittingRows)                                  |    17 |     3 | medium   |
| D80 | A second flat wrapper hides config errors from the innermost strategy                                                           | src/layout/inner-config.ts:112 (compositeSpec)                            |    17 |     1 | low      |
| D81 | Flowed pagination puts items on pages of their own even when an ordered prefix of them would fit on one page                    | src/layout/page.ts:267 (paginate)                                         |    18 |     2 | medium   |
| D82 | An assigned pager nested directly inside a flowed pager can hide every child                                                    | src/layout/page.ts:103 (innerOptions)                                     |    18 |     1 | medium   |
| D83 | Flat config conflicts are reported for options that only the outer wrapper reads                                                | src/layout/inner-config.ts:98 (compositeSpec)                             |    18 |     3 | low      |
| D84 | The justified strategy accepts misspelled pocket dimension keys without any diagnostic                                          | src/layout/justified.ts:119 (justifiedStrategy)                           |    18 |     2 | low      |
| D85 | A flowed strip places the reveal handle of a hidden pane that leads a page on the preceding page                                | src/layout/page.ts:285 (paginate)                                         |    19 |     1 | medium   |
| D86 | The nested config check reports an active desktop setting as ignored                                                            | src/layout/inner-config.ts:100 (compositeSpec)                            |    19 |     1 | low      |
| D87 | Assigned-pager visibility queries report as shown the children that the inner layout withholds on the current page              | src/layout/page.ts:674 (shownChildren)                                    |    19 |     2 | medium   |
| D88 | With a page bar, cell drops are rejected for scrolled grid rows that extend below the page body                                 | src/layout/page.ts:749 (cellAt)                                           |    19 |     1 | medium   |
| D89 | Assigned-page drop acceptance rejects a same-parent reorder even though page capacity is unchanged                              | src/layout/page.ts:730 (pageStrategy.canAccept)                           |    21 |     1 | medium   |
| D90 | Flowed pagination reruns the inner layout for every prefix of a page, wasting work                                              | src/layout/page.ts:269 (paginate)                                         |    21 |     1 | medium   |
