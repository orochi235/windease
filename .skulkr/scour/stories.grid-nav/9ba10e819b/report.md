# stories.grid-nav: saturation

Repeated blind reviews of the area `stories.grid-nav` (5 files, 1567 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (10.3%). The next defect should cost about $0.44. `skulkr scour report stories.grid-nav` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.31 |    $0.04 |     1.5 |
|   2 | codex  |        9 |   2 |        9 |   2 |   7 |        9.1 |    0.1 |     1.6% | $0.40 |    $0.08 |     1.5 |
|   3 | codex  |       10 |   3 |       12 |   4 |   2 |       14.7 |    2.7 |    10.3% | $0.47 |    $0.10 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       12 |       14.7 |    2.7 |    10.3% |       – |
| all sources | Chao2     |         3 |       12 |        3.0 |    2.7 |    10.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                             | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | The lock comparison reuses boards that have already moved the selection                                                      | src/react/stories/MoveNodes.stories.tsx:262 (OneBatchVersusALoop) |     1 |     3 | medium   |
| D2  | Reset leaves cell-drop checked while turning the behavior off                                                                | src/react/stories/Grid.stories.tsx:308 (PeriodicTable)            |     1 |     3 | medium   |
| D3  | The periodic table clips its unplaced readout                                                                                | src/react/stories/Grid.stories.tsx:385 (PeriodicTable)            |     1 |     3 | medium   |
| D4  | A distant period entered in the form can collapse every tile                                                                 | src/react/stories/Grid.stories.tsx:359 (PeriodicTable)            |     1 |     2 | medium   |
| D5  | Dock alignment controls undo icon moves                                                                                      | src/react/stories/Grid.stories.tsx:467 (Dock)                     |     1 |     3 | medium   |
| D6  | Changing the fitted grid's count silently switches its orientation                                                           | src/react/stories/Grid.stories.tsx:726 (FittedGrid)               |     1 |     3 | low      |
| D7  | The minimum row-height readout can exceed the minimum applied to the layout                                                  | src/react/stories/Justified.stories.tsx:126 (Photos)              |     1 |     3 | low      |
| D8  | The loop comparison's result depends on the order in which the checkboxes are toggled                                        | src/react/stories/MoveNodes.stories.tsx:146 (Board)               |     2 |     1 | medium   |
| D9  | Photos describes the row height, which is only a soft preference, as a guaranteed floor                                      | src/react/stories/Justified.stories.tsx:65 (Photos)               |     2 |     2 | low      |
| D10 | Moving an element onto an occupied cell in the periodic table can unplace the existing occupant instead of the moved element | src/react/stories/Grid.stories.tsx:329 (PeriodicTable)            |     3 |     1 | medium   |
| D11 | The Justified story's description leaves out when the last row still fills while Justify last row is unchecked               | src/react/stories/Justified.stories.tsx:63 (Photos)               |     3 |     1 | low      |
| D12 | The custom wrapAround navigation policy still follows the original order after a keyboard reorder                            | src/react/stories/NavigationPolicy.stories.tsx:64 (wrapAround)    |     3 |     1 | medium   |
