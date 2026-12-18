# stories.grid-nav: saturation

Repeated blind reviews of the area `stories.grid-nav` (6 files, 1567 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.1%); the next defect would cost about $0.39, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.39. `skulkr scour report stories.grid-nav` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        5 |        5.1 |    0.1 |     3.3% |       – |
| all sources | Chao2     |        13 |       32 |       13.0 |    3.3 |    13.1% |       – |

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
