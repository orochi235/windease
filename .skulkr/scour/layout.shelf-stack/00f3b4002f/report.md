# layout.shelf-stack: saturation

Repeated blind reviews of the area `layout.shelf-stack` (5 files, 768 lines) at the frozen commit
`00f3b4002f`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.20. `skulkr ledger report layout.shelf-stack` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.24 |    $0.02 |     1.6 |
|   2 | codex  |        9 |   1 |       11 |   3 |   8 |       11.3 |    0.3 |     2.5% | $0.46 |    $0.06 |     1.9 |
|   3 | codex  |        6 |   0 |       11 |   3 |   2 |       12.5 |    1.5 |     7.2% | $0.40 |    $0.10 |     1.9 |
|   4 | codex  |        5 |   2 |       13 |   5 |   2 |       17.7 |    4.7 |    14.6% | $0.35 |    $0.11 |     2.1 |
|   5 | codex  |        5 |   2 |       15 |   5 |   4 |       17.5 |    2.5 |    11.5% | $0.36 |    $0.12 |     2.2 |
|   6 | codex  |        5 |   1 |       16 |   6 |   4 |       19.8 |    3.8 |    14.8% | $0.32 |    $0.13 |     1.7 |
|   7 | codex  |        5 |   3 |       18 |   8 |   4 |       24.9 |    6.9 |    20.2% | $0.32 |    $0.14 |     1.7 |
|   8 | codex  |        5 |   2 |       20 |   9 |   5 |       27.1 |    7.1 |    21.0% | $0.36 |    $0.14 |     1.8 |
|   9 | codex  |        4 |   0 |       20 |   8 |   5 |       25.7 |    5.7 |    17.7% | $0.40 |    $0.16 |     1.9 |
|  10 | codex  |        5 |   1 |       21 |   8 |   5 |       26.8 |    5.8 |    16.7% | $0.36 |    $0.17 |     1.6 |
|  11 | codex  |        7 |   6 |       27 |  14 |   5 |       44.8 |   17.8 |    27.2% | $0.49 |    $0.15 |     3.2 |
|  12 | codex  |        8 |   3 |       30 |  12 |  10 |       36.6 |    6.6 |    18.6% | $0.37 |    $0.15 |     2.1 |
|  13 | codex  |        6 |   1 |       31 |  13 |   6 |       44.0 |   13.0 |    19.8% | $0.45 |    $0.16 |     2.3 |
|  14 | codex  |        4 |   2 |       33 |  15 |   6 |       50.4 |   17.4 |    21.7% | $0.34 |    $0.16 |     1.9 |
|  15 | codex  |        7 |   1 |       34 |  15 |   6 |       51.5 |   17.5 |    19.7% | $0.47 |    $0.17 |     2.6 |
|  16 | codex  |        5 |   5 |       39 |  20 |   6 |       70.3 |   31.3 |    25.0% | $0.39 |    $0.16 |     2.4 |
|  17 | codex  |        4 |   3 |       42 |  22 |   7 |       74.5 |   32.5 |    26.1% | $0.42 |    $0.16 |     2.3 |
|  18 | codex  |        4 |   2 |       44 |  22 |   9 |       69.4 |   25.4 |    24.7% | $0.48 |    $0.16 |     2.7 |
|  19 | codex  |        4 |   1 |       45 |  21 |  10 |       65.9 |   20.9 |    22.4% | $0.48 |    $0.17 |     2.4 |
|  20 | codex  |        5 |   2 |       47 |  22 |  10 |       70.0 |   23.0 |    22.3% | $0.43 |    $0.17 |     2.0 |
|  21 | codex  |        5 |   2 |       49 |  22 |  11 |       70.0 |   21.0 |    21.2% | $0.38 |    $0.17 |     1.8 |
|  22 | codex  |        3 |   0 |       49 |  22 |  11 |       70.0 |   21.0 |    20.6% | $0.40 |    $0.18 |     2.4 |
|  23 | codex  |        6 |   6 |       55 |  28 |  11 |       89.1 |   34.1 |    25.0% | $0.42 |    $0.17 |     2.6 |
|  24 | codex  |        5 |   1 |       56 |  25 |  15 |       76.0 |   20.0 |    21.0% | $0.42 |    $0.17 |     2.2 |
|  25 | codex  |        6 |   3 |       59 |  27 |  14 |       84.0 |   25.0 |    21.7% | $0.44 |    $0.17 |     2.2 |
|  26 | codex  |        3 |   1 |       60 |  26 |  16 |       80.3 |   20.3 |    20.3% | $0.35 |    $0.17 |     1.9 |
|  27 | codex  |        4 |   1 |       61 |  27 |  14 |       86.1 |   25.1 |    20.6% | $0.39 |    $0.18 |     2.0 |
|  28 | codex  |        5 |   1 |       62 |  27 |  15 |       85.4 |   23.4 |    19.8% | $0.41 |    $0.18 |     2.1 |
|  29 | codex  |        4 |   4 |       66 |  31 |  15 |       96.9 |   30.9 |    22.2% | $0.44 |    $0.18 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        4 |          – |      – |        – |       – |
| all sources | Chao2     |        29 |       66 |       29.0 |   30.9 |    22.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                  | where                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | A hide bury can restore some panes and then throw before hiding the victim                                                                                              | src/layout/seam-bury.ts:196 (commitBury)                |     1 |     3 | medium   |
| D2  | A hide bury can leave dragged sizes in place under publication throttling                                                                                               | src/layout/seam-bury.ts:186 (commitBury)                |     1 |     1 | medium   |
| D3  | A hide bury can skip restoring a controlled pane whose last resize is still queued                                                                                      | src/layout/seam-bury.ts:195 (commitBury)                |     1 |     1 | medium   |
| D4  | A bounded shelf rejects an item that fits turned in the current row                                                                                                     | src/layout/shelf.ts:77 (shelfStrategy.layout)           |     1 |     3 | medium   |
| D5  | Split previews omit sizing hints that the committed split uses                                                                                                          | src/layout/split-preview.ts:26 (splitPreviewPlacements) |     1 |     3 | medium   |
| D6  | Split previews lose the original slot's stacking level                                                                                                                  | src/layout/split-preview.ts:35 (splitPreviewPlacements) |     1 |     2 | medium   |
| D7  | Stacked tab bars can extend outside their reported band                                                                                                                 | src/layout/stack.ts:86 (stackBands)                     |     1 |     3 | medium   |
| D8  | Sparse frozen cells hide a seam through uncovered rows                                                                                                                  | src/layout/sticky.ts:38 (frozenBands)                   |     1 |     3 | medium   |
| D9  | A hide bury overwrites unrelated size changes made after the gesture began                                                                                              | src/layout/seam-bury.ts:185 (commitBury)                |     1 |     3 | medium   |
| D10 | A one-pane split preview leaves the original target visible under the incoming pane                                                                                     | src/layout/split-preview.ts:36 (splitPreviewPlacements) |     1 |     2 | medium   |
| D11 | An armed seam stays armed after both of its ends become pinned                                                                                                          | src/layout/seam-bury.ts:85 (trackBury)                  |     2 |     1 | low      |
| D12 | Split previews leave out the deprecated placement alias that the committed split strategy receives                                                                      | src/layout/split-preview.ts:37 (splitPreviewPlacements) |     4 |     2 | medium   |
| D13 | An armed seam stays armed after the user drags the pane back above its floor, so the pane can still be destroyed                                                        | src/layout/seam-bury.ts:85 (trackBury)                  |     4 |     2 | medium   |
| D14 | Split preview sizes the new group from the target child's old slot rather than the slot the committed split gives it                                                    | src/layout/split-preview.ts:43 (splitPreviewPlacements) |     5 |     1 | medium   |
| D15 | An empty sticky pane's band clips a seam that should stay visible                                                                                                       | src/layout/sticky.ts:78 (clipUnderBand)                 |     5 |     1 | low      |
| D16 | Live split preview lays out the dragged pane with sizing hints that its committed wrapper does not carry, so the preview and the committed layout differ                | src/layout/split-preview.ts:36 (splitPreviewPlacements) |     6 |     1 | medium   |
| D17 | A rotated item opens a taller bounded shelf even when it could start the next shelf upright                                                                             | src/layout/shelf.ts:81 (shelfStrategy.layout)           |     7 |     2 | low      |
| D18 | Split preview flattens the child depths that the split strategy produces                                                                                                | src/layout/split-preview.ts:49 (splitPreviewPlacements) |     7 |     3 | low      |
| D19 | A fast reversal subtracts the old overshoot from the push at the opposite clamp                                                                                         | src/layout/seam-bury.ts:74 (trackBury)                  |     7 |     3 | medium   |
| D20 | Split previews discard a strategy's null initial state, so the preview does not start from the state the strategy declares                                              | src/layout/split-preview.ts:42 (splitPreviewPlacements) |     8 |     3 | low      |
| D21 | Skyline's documented rotation tie-break is not the one its layout actually applies                                                                                      | src/layout/skyline.ts:83 (skylineStrategy)              |     8 |     1 | low      |
| D22 | A placement observer that runs during a seam hide can leave the hide half committed                                                                                     | src/layout/seam-bury.ts:224 (commitBury)                |    10 |     1 | medium   |
| D23 | A placement owner that throws during a seam hide leaves some panes restored and the hide only partly applied                                                            | src/layout/seam-bury.ts:265 (commitBury)                |    11 |     5 | medium   |
| D24 | If the target is removed during a gesture, a seam reveal can show a replacement node or throw                                                                           | src/layout/seam-bury.ts:281 (commitReveal)              |    11 |     4 | medium   |
| D25 | Skyline rounds a flush neighbor's edge inward, so a box that fits can be left unplaced                                                                                  | src/layout/skyline.ts:30 (topOver)                      |    11 |     1 | medium   |
| D26 | Headless frozen-band clipping hides parts of a seam that have nothing covering them                                                                                     | src/layout/sticky.ts:53 (frozenBands)                   |    11 |     5 | medium   |
| D27 | On a seam hide, a sibling that replaced a pane during the gesture is given that pane's captured size                                                                    | src/layout/seam-bury.ts:246 (commitBury)                |    11 |     4 | medium   |
| D28 | A stack reports a focusable child even when its tabs take up the whole body                                                                                             | src/layout/stack.ts:127 (shownChildren)                 |    11 |     3 | low      |
| D29 | Rejected wide skyline items repeatedly rescan the same outline                                                                                                          | src/layout/skyline.ts:63 (lowestSpot)                   |    12 |     1 | medium   |
| D30 | Shelf visibility reports sprites smaller than the focusable extent                                                                                                      | src/layout/shelf.ts:57 (shelfStrategy.shownChildren)    |    12 |     1 | low      |
| D31 | Split preview keeps a floating placement that the committed drop clears, so the preview and the committed layout differ                                                 | src/layout/split-preview.ts:27 (splitPreviewPlacements) |    12 |     1 | medium   |
| D32 | A seam hide can leave keyboard focus on a pane that it restores to zero width                                                                                           | src/layout/seam-bury.ts:259 (commitBury)                |    13 |     1 | medium   |
| D33 | A seam reveal shows a pane that a callback moved out of the seam during transaction.begin, because the target is not rechecked after begin                              | src/layout/seam-bury.ts:283 (commitReveal)              |    14 |     1 | low      |
| D34 | A seam hide still commits after its parent's arrangement becomes locked during the gesture                                                                              | src/layout/seam-bury.ts:239 (commitBury)                |    14 |     2 | medium   |
| D35 | Split preview keeps the target pane's collapse extent from the outer parent, which the committed split does not give it, so the preview and the committed layout differ | src/layout/split-preview.ts:36 (splitPreviewPlacements) |    15 |     1 | medium   |
| D36 | A seam without a bury action can still destroy a pane                                                                                                                   | src/layout/seam-bury.ts:200 (commitBury)                |    16 |     1 | high     |
| D37 | A stale bury can affect a pane that has left the seam                                                                                                                   | src/layout/seam-bury.ts:200 (commitBury)                |    16 |     1 | medium   |
| D38 | Bury restoration can erase a placement edit on the other axis                                                                                                           | src/layout/seam-bury.ts:229 (commitBury)                |    16 |     2 | medium   |
| D39 | Shelf measures withheld text at a different width from the width it packs                                                                                               | src/layout/shelf.ts:36 (keepWrappingWidths)             |    16 |     2 | medium   |
| D40 | Destroy buries bypass a parent arrange lock                                                                                                                             | src/layout/seam-bury.ts:200 (commitBury)                |    16 |     2 | medium   |
| D41 | A pending hide bury restores captured sizes onto replacement panes that reuse the captured IDs                                                                          | src/layout/seam-bury.ts:213 (commitBury)                |    17 |     5 | medium   |
| D42 | Rotated shelf items feed their swapped footprint back as their natural size                                                                                             | src/layout/shelf.ts:129 (layout)                        |    17 |     2 | medium   |
| D43 | Skyline measures initially withheld text at the viewport width and can keep it offscreen                                                                                | src/layout/skyline.ts:139 (layout)                      |    17 |     4 | medium   |
| D44 | A destroy bury throws when a descendant of the buried pane is destroy-locked                                                                                            | src/layout/seam-bury.ts:200 (commitBury)                |    18 |     1 | medium   |
| D45 | Scrolling can leave only an offscreen fragment of a seam clipped by frozen bands                                                                                        | src/layout/sticky.ts:167 (clipUnderBands)               |    18 |     4 | medium   |
| D46 | Replacing a fallback tab overwrites the stack's explicit selection                                                                                                      | src/layout/stack.ts:146 (renameChild)                   |    19 |     1 | low      |
| D47 | The documented desktop shelf padding has no effect                                                                                                                      | src/layout/shelf.ts:72 (shelfStrategy.configSpec)       |    20 |     1 | low      |
| D48 | A destroy bury throws when the victim itself acquires a destroy lock during the gesture, before release                                                                 | src/layout/seam-bury.ts:201 (commitBury)                |    20 |     2 | medium   |
| D49 | Shelf can start a new row even when the only usable rotation fits the current row                                                                                       | src/layout/shelf.ts:115 (shelfStrategy.layout)          |    21 |     1 | low      |
| D50 | Coordinated hide restoration can deliver a stale placement bag to a later owner                                                                                         | src/layout/seam-bury.ts:246 (commitBury)                |    21 |     1 | medium   |
| D51 | Shelf underreports overflow when padding exceeds a narrow viewport                                                                                                      | src/layout/shelf.ts:88 (shelfStrategy.layout)           |    23 |     5 | medium   |
| D52 | Width-sorted shelf packing can cause flowed pagination to split a fitting page                                                                                          | src/layout/shelf.ts:100 (shelfStrategy.layout)          |    23 |     2 | medium   |
| D53 | Stack limits drop the tab band when no tab sets a floor on that axis                                                                                                    | src/layout/stack.ts:182 (stackStrategy.limits)          |    23 |     2 | medium   |
| D54 | Stack layout and stack limits disagree over a collapsed tab's floor                                                                                                     | src/layout/stack.ts:180 (stackStrategy.limits)          |    23 |     4 | medium   |
| D55 | Canceling a custom seam can erase an unrelated size update                                                                                                              | src/layout/seam-bury.ts:254 (restoreSeam)               |    23 |     3 | medium   |
| D56 | A newly locked, untouched workspace root can block custom seam cancellation                                                                                             | src/layout/seam-bury.ts:261 (restoreSeam)               |    23 |     4 | medium   |
| D57 | A stale reveal handle can show a pane that moved to another container                                                                                                   | src/layout/seam-bury.ts:436 (commitReveal)              |    24 |     1 | medium   |
| D58 | A custom seam writer can restore a captured size onto a replacement pane                                                                                                | src/layout/seam-bury.ts:268 (restoreSeam)               |    25 |     1 | medium   |
| D59 | Changing an unrelated lock prevents a seam cancel from undoing a size hold                                                                                              | src/layout/seam-bury.ts:261 (restoreSeam)               |    25 |     2 | low      |
| D60 | A nested stack loses the size cap shared by all its tabs                                                                                                                | src/layout/stack.ts:175 (stackStrategy.limits)          |    25 |     2 | medium   |
| D61 | Padded shelf reports overflow even when the placed content fits                                                                                                         | src/layout/shelf.ts:88 (shelfStrategy.layout)           |    26 |     1 | low      |
| D62 | A frozen pane hides a seam as soon as it overlaps one edge of it                                                                                                        | src/layout/sticky.ts:157 (clipUnderBands)               |    27 |     1 | low      |
| D63 | A controlled seam cancel can restore a captured size onto a pane that another placement owner just moved during the restore                                             | src/layout/seam-bury.ts:268 (restoreSeam)               |    28 |     1 | medium   |
| D64 | Clipping a seam without a viewport can discard its longest exposed stretch                                                                                              | src/layout/sticky.ts:190 (clipUnderBands)               |    29 |     1 | low      |
| D65 | A root seam that names only childId captures none of that root's size                                                                                                   | src/layout/seam-bury.ts:186 (captureSeam)               |    29 |     1 | low      |
| D66 | An earlier placement owner can have its new width overwritten during a seam hide                                                                                        | src/layout/seam-bury.ts:409 (commitBury)                |    29 |     1 | medium   |
| D67 | Splitting a hidden first tab can take over the stack body from the visible fallback tab                                                                                 | src/layout/stack.ts:168 (renameChild)                   |    29 |     1 | low      |
