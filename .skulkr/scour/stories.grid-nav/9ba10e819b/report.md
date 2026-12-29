# stories.grid-nav: saturation

Repeated blind reviews of the area `stories.grid-nav` (9 files, 1567 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: D49 has been found 6 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr ledger report stories.grid-nav` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.31 |    $0.04 |     1.5 |
|   2 | codex  |        9 |   2 |        9 |   2 |   7 |        9.1 |    0.1 |     1.6% | $0.40 |    $0.08 |     1.5 |
|   3 | codex  |       10 |   3 |       12 |   4 |   2 |       14.7 |    2.7 |    10.3% | $0.47 |    $0.10 |     1.9 |
|   4 | codex  |        4 |   4 |       16 |   8 |   2 |       28.0 |   12.0 |    22.9% | $0.37 |    $0.10 |     1.6 |
|   5 | codex  |        7 |   3 |       19 |   7 |   6 |       22.3 |    3.3 |    13.2% | $0.39 |    $0.10 |     1.8 |
|   6 | codex  |        5 |   1 |       20 |   7 |   6 |       23.4 |    3.4 |    13.0% | $0.38 |    $0.12 |     1.8 |
|   7 | codex  |        5 |   4 |       24 |  11 |   6 |       32.6 |    8.6 |    21.2% | $0.52 |    $0.12 |     2.6 |
|   8 | codex  |        4 |   3 |       27 |  13 |   7 |       37.6 |   10.6 |    23.5% | $0.50 |    $0.12 |     2.5 |
|   9 | codex  |        5 |   0 |       27 |   9 |  11 |       30.3 |    3.3 |    13.3% | $0.45 |    $0.14 |     1.8 |
|  10 | codex  |        2 |   2 |       29 |  11 |  11 |       34.0 |    5.0 |    16.7% | $0.30 |    $0.14 |     1.3 |
|  11 | codex  |        3 |   2 |       31 |  12 |  12 |       36.5 |    5.5 |    17.5% | $0.33 |    $0.14 |     1.5 |
|  12 | codex  |        2 |   1 |       32 |  12 |  13 |       37.1 |    5.1 |    17.0% | $0.33 |    $0.15 |     2.0 |
|  13 | codex  |        3 |   0 |       32 |  10 |  14 |       35.3 |    3.3 |    13.1% | $0.30 |    $0.16 |     1.6 |
|  14 | codex  |        2 |   2 |       34 |  12 |  14 |       38.8 |    4.8 |    15.9% | $0.37 |    $0.16 |     1.5 |
|  15 | codex  |        3 |   2 |       36 |  13 |  15 |       41.3 |    5.3 |    16.7% | $0.43 |    $0.16 |     2.1 |
|  16 | codex  |        5 |   2 |       38 |  13 |  16 |       43.0 |    5.0 |    15.5% | $0.41 |    $0.16 |     2.0 |
|  17 | codex  |        4 |   2 |       40 |  14 |  17 |       45.4 |    5.4 |    16.0% | $0.50 |    $0.17 |     2.4 |
|  18 | codex  |        3 |   2 |       42 |  16 |  17 |       49.1 |    7.1 |    18.0% | $0.59 |    $0.17 |     2.9 |
|  19 | codex  |        2 |   0 |       42 |  16 |  16 |       49.6 |    7.6 |    17.8% | $0.46 |    $0.19 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       10 |       17.5 |    7.5 |    27.9% |       – |
| all sources | Chao2     |        19 |       42 |       19.0 |    7.6 |    17.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | The lock comparison reuses boards that have already moved the selection                                                       | src/react/stories/MoveNodes.stories.tsx:262 (OneBatchVersusALoop)      |     1 |     3 | medium   |
| D2  | Reset leaves cell-drop checked while turning the behavior off                                                                 | src/react/stories/Grid.stories.tsx:308 (PeriodicTable)                 |     1 |     3 | medium   |
| D3  | The periodic table clips its unplaced readout                                                                                 | src/react/stories/Grid.stories.tsx:385 (PeriodicTable)                 |     1 |     3 | medium   |
| D4  | A distant period entered in the form can collapse every tile                                                                  | src/react/stories/Grid.stories.tsx:359 (PeriodicTable)                 |     1 |     2 | medium   |
| D5  | Dock alignment controls undo icon moves                                                                                       | src/react/stories/Grid.stories.tsx:467 (Dock)                          |     1 |     3 | medium   |
| D6  | Changing the fitted grid's count silently switches its orientation                                                            | src/react/stories/Grid.stories.tsx:726 (FittedGrid)                    |     1 |     3 | low      |
| D7  | The minimum row-height readout can exceed the minimum applied to the layout                                                   | src/react/stories/Justified.stories.tsx:126 (Photos)                   |     1 |     3 | low      |
| D8  | The loop comparison's result depends on the order in which the checkboxes are toggled                                         | src/react/stories/MoveNodes.stories.tsx:146 (Board)                    |     2 |     1 | medium   |
| D9  | Photos describes the row height, which is only a soft preference, as a guaranteed floor                                       | src/react/stories/Justified.stories.tsx:65 (Photos)                    |     2 |     2 | low      |
| D10 | Moving an element onto an occupied cell in the periodic table can unplace the existing occupant instead of the moved element  | src/react/stories/Grid.stories.tsx:329 (PeriodicTable)                 |     3 |     1 | medium   |
| D11 | The Justified story's description leaves out when the last row still fills while Justify last row is unchecked                | src/react/stories/Justified.stories.tsx:63 (Photos)                    |     3 |     1 | low      |
| D12 | The custom wrapAround navigation policy still follows the original order after a keyboard reorder                             | src/react/stories/NavigationPolicy.stories.tsx:64 (wrapAround)         |     3 |     1 | medium   |
| D13 | The Periodic Table's Place form puts an element on a cell that a flowed element already occupies                              | src/react/stories/Grid.stories.tsx:349 (PeriodicTable)                 |     4 |     3 | medium   |
| D14 | Turning off dashboard compaction after a resize makes Network disappear                                                       | src/react/stories/Grid.stories.tsx:658 (CompactToggle)                 |     4 |     2 | medium   |
| D15 | Reset keeps the previous Periodic Table form values, so they can be applied again                                             | src/react/stories/Grid.stories.tsx:399 (PeriodicTable)                 |     4 |     2 | low      |
| D16 | Frozen Headers labels column A as sticky, but it scrolls away                                                                 | src/react/stories/Grid.stories.tsx:869 (FrozenHeaders)                 |     4 |     2 | low      |
| D17 | Clearing a periodic-table coordinate field silently submits zero instead of rejecting the empty value                         | src/react/stories/Grid.stories.tsx:395 (PeriodicTable)                 |     5 |     2 | low      |
| D18 | The navigation comparison story starts with keyboard focus on the second board instead of the first                           | src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)          |     5 |     1 | low      |
| D19 | Locking Charlie can leave the lock-refusal example with no locked node in the selection, so the refusal is never demonstrated | src/react/stories/MoveNodes.stories.tsx:215 (OneBatchVersusALoop)      |     5 |     1 | low      |
| D20 | The navigation comparison story takes keyboard focus as soon as it mounts                                                     | src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)          |     6 |     1 | low      |
| D21 | The periodic table's third row stops being a drop target once it has no elements in it                                        | src/react/stories/Grid.stories.tsx:268 (TABLE_CONFIG)                  |     7 |     2 | low      |
| D22 | With padding set to zero, the outer edges of the Grid story's panels are clipped                                              | src/react/stories/Grid.stories.tsx:80 (Grid)                           |     7 |     1 | low      |
| D23 | Once every pane has been moved out of the right group, the keyboard-move demo is stuck                                        | src/react/stories/KeyboardMove.stories.tsx:90 (MoveWithShiftArrow)     |     7 |     2 | low      |
| D24 | The navigation policy instructions leave out that the policy needs usable geometry to work                                    | src/react/stories/NavigationPolicy.stories.tsx:145 (WrappingAtTheEnds) |     7 |     2 | low      |
| D25 | The justified gallery's minimum row height control cannot reach zero, so a zero minimum cannot be demonstrated                | src/react/stories/Justified.stories.tsx:129 (Photos)                   |     8 |     2 | low      |
| D26 | A periodic-table placement that the form rejects still permanently changes the other element's placement                      | src/react/stories/Grid.stories.tsx:362 (PeriodicTable form submission) |     8 |     1 | low      |
| D27 | When a cell drop lands on an occupied cell, the periodic table silently falls back to flow placement                          | src/react/stories/Grid.stories.tsx:316 (CellDropToggle)                |     8 |     2 | medium   |
| D28 | The custom wrapAround navigation policy still follows the original order after a keyboard reorder                             | src/react/stories/NavigationPolicy.stories.tsx:64 (wrapAround)         |     – |     0 | medium   |
| D29 | The navigation comparison story starts with keyboard focus on the second board instead of the first                           | src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)          |     – |     0 | low      |
| D30 | The navigation comparison story takes keyboard focus as soon as it mounts                                                     | src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)          |     – |     0 | low      |
| D31 | The navigation policy instructions leave out that the policy needs usable geometry to work                                    | src/react/stories/NavigationPolicy.stories.tsx:145 (WrappingAtTheEnds) |     – |     0 | low      |
| D32 | At ordinary viewport widths the navigation comparison story pushes the custom board offscreen                                 | src/react/stories/NavigationPolicy.stories.tsx:101 (Board)             |     – |     0 | low      |
| D33 | Arrow keys that the navigation policy refuses are not default-prevented, so they still scroll the page                        | src/react/stories/NavigationPolicy.stories.tsx:137 (WrappingAtTheEnds) |     – |     0 | low      |
| D34 | Running the loop a second time changes the input order used for the comparison                                                | src/react/stories/MoveNodes.stories.tsx:147 (Board.run)                |    10 |     2 | low      |
| D35 | The periodic table keeps reporting a cell as occupied after a drag has freed it                                               | src/react/stories/Grid.stories.tsx:338 (PeriodicTable)                 |    10 |     3 | low      |
| D36 | Changing the content-sized grid controls leaves the original tiles and column limit in place                                  | src/react/stories/Grid.stories.tsx:211 (ContentSizedGrid)              |    11 |     2 | medium   |
| D37 | The batch-move explanation overstates which insertions a destination pin can relocate                                         | src/react/stories/MoveNodes.stories.tsx:260 (OneBatchVersusALoop)      |    11 |     1 | low      |
| D38 | The periodic table blocks out-of-range rows before it can demonstrate unplaced cells                                          | src/react/stories/Grid.stories.tsx:382 (PeriodicTable)                 |    12 |     2 | low      |
| D39 | PageDots shows the current page only visually, so assistive technology cannot tell which page is current                      | src/react/stories/PageDots.tsx:17 (PageDots)                           |     – |     0 | low      |
| D40 | Paged Grid loses its second drop row when the last card in that row leaves                                                    | src/react/stories/PagedGrid.stories.tsx:47 (makeBoard)                 |     – |     0 | medium   |
| D41 | A drop on an occupied cell or a gutter silently inserts the card into a different cell                                        | src/react/stories/PagedGrid.stories.tsx:46 (makeBoard)                 |     – |     0 | medium   |
| D42 | On a narrow touch screen the paged-grid demo cannot drag a card from the inbox to the rightmost column                        | src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)                 |     – |     0 | medium   |
| D43 | The paged grid accepts a card dropped on the page switcher                                                                    | src/react/stories/PagedGrid.stories.tsx:46 (makeBoard)                 |     – |     0 | medium   |
| D44 | On mobile, the paged grid squeezes inbox cards so narrow that their labels disappear                                          | src/react/stories/PagedGrid.stories.tsx:57 (makeBoard)                 |     – |     0 | medium   |
| D45 | On phones, cards returned to the inbox overflow and spill over the board                                                      | src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)                 |     – |     0 | medium   |
| D46 | The paged grid can put its rightmost drop cells outside the Ladle story pane, so they cannot be reached as drop targets       | src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)                 |     – |     0 | medium   |
| D47 | Cell Drop keeps saying Page 1 refuses drops after the page has a vacancy                                                      | src/react/stories/PagedGrid.stories.tsx:129 (CellDrop)                 |     – |     0 | low      |
| D48 | Cell Drop can commit a held drag against a different page than the one it was aimed at                                        | src/react/stories/PagedGrid.stories.tsx:119 (CellDrop)                 |     – |     0 | low      |
| D49 | The periodic table keeps showing a cell refusal after the user edits the request                                              | src/react/stories/Grid.stories.tsx:437 (PeriodicTable)                 |    14 |     6 | low      |
| D50 | The move comparison keeps a stale lock error after the selection changes                                                      | src/react/stories/MoveNodes.stories.tsx:134 (Board)                    |    14 |     3 | low      |
| D51 | Changing the tile count recreates a fitted grid with the wrong orientation                                                    | src/react/stories/Grid.stories.tsx:825 (FittedGrid)                    |    15 |     2 | low      |
| D52 | A pane added by the Split Row story cannot itself be split                                                                    | src/react/stories/PagedGrid.stories.tsx:254 (SplitRow)                 |    15 |     2 | low      |
| D53 | The fixed spreadsheet clips its last column behind the zone border                                                            | src/react/stories/Grid.stories.tsx:649 (Spreadsheet)                   |    16 |     1 | low      |
| D54 | The packing story silently drops the secondary sort when the primary sort is none                                             | src/react/stories/Pack.stories.tsx:196 (PackedBoxes)                   |    16 |     1 | low      |
| D55 | The frozen spreadsheet has no keyboard entry point for scrolling                                                              | src/react/stories/Grid.stories.tsx:947 (FrozenHeaders)                 |    17 |     1 | low      |
| D56 | Selecting only Echo consumes both move comparisons without moving a pane                                                      | src/react/stories/MoveNodes.stories.tsx:157 (Board)                    |    17 |     1 | low      |
| D57 | The custom wrapAround navigation policy stops wrapping when the first pane is hidden by CSS                                   | src/react/stories/NavigationPolicy.stories.tsx:63 (wrapAround)         |    18 |     1 | low      |
| D58 | PageDots crashes on a click affordance named like a page but carrying no metadata                                             | src/react/stories/PageDots.tsx:13 (PageDots)                           |    18 |     1 | low      |
