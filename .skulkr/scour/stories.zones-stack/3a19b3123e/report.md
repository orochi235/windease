# stories.zones-stack: saturation

Repeated blind reviews of the area `stories.zones-stack` (10 files, 1557 lines) at the frozen commit
`3a19b3123e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.0%). The next defect should cost about $0.22. `skulkr scour report stories.zones-stack` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.31 |    $0.03 |     2.1 |
|   2 | codex  |       11 |   0 |       12 |   2 |  10 |       12.1 |    0.1 |     0.8% | $0.53 |    $0.07 |     2.1 |
|   3 | codex  |        9 |   2 |       14 |   4 |   3 |       15.8 |    1.8 |     7.4% | $0.45 |    $0.09 |     1.9 |
|   4 | codex  |        4 |   4 |       18 |   8 |   3 |       26.0 |    8.0 |    18.3% | $0.42 |    $0.10 |     2.2 |
|   5 | codex  |        4 |   3 |       21 |  10 |   4 |       31.0 |   10.0 |    21.4% | $0.39 |    $0.10 |     1.9 |
|   6 | codex  |        3 |   2 |       23 |  12 |   3 |       43.0 |   20.0 |    26.0% | $0.38 |    $0.11 |     2.0 |
|   7 | codex  |        3 |   0 |       23 |  10 |   5 |       31.6 |    8.6 |    19.0% | $0.51 |    $0.13 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        9 |       15.8 |    6.8 |    35.1% |       – |
| all sources | Chao2     |         7 |       23 |        7.0 |    8.6 |    19.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Playground's Snapshot button produces JSON that deserialize rejects                                        | src/react/stories/Playground.stories.tsx:410 (serializeSafely)         |     1 |     3 | medium   |
| D2  | Playground's Pin button throws after pinning is disabled                                                   | src/react/stories/Playground.stories.tsx:207 (Playground)              |     1 |     3 | medium   |
| D3  | Recursive Split leaves its store exposed after the story unmounts                                          | src/react/stories/RecursiveSplit.stories.tsx:65 (SplitResize)          |     1 |     3 | low      |
| D4  | Playground leaves its store exposed after the story unmounts                                               | src/react/stories/Playground.stories.tsx:130 (Playground)              |     1 |     2 | low      |
| D5  | Playground can crash when users combine its grid capacity controls                                         | src/react/stories/Playground.stories.tsx:338 (ZoneControls)            |     1 |     3 | medium   |
| D6  | Playground leaves the Main–Dock and Sidebar resize seams inoperable                                        | src/react/stories/Playground.stories.tsx:170 (Playground group chrome) |     1 |     3 | medium   |
| D7  | Playground lets a panel become a sibling of the demo zones                                                 | src/react/stories/Playground.stories.tsx:271 (Playground)              |     1 |     1 | medium   |
| D8  | Parallel Zones lets keyboard transfers bypass its four-panel limit                                         | src/react/stories/ParallelZonesDnd.stories.tsx:77 (ZoneShell)          |     1 |     3 | medium   |
| D9  | Flowed Pages inserts after a tile when dropped on its right half                                           | src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)              |     1 |     3 | low      |
| D10 | Paged Grid loses its second drop row when the last card in that row leaves                                 | src/react/stories/PagedGrid.stories.tsx:47 (makeBoard)                 |     1 |     2 | medium   |
| D11 | Playground accepts row and maximum-column edits that its layout ignores                                    | src/react/stories/Playground.stories.tsx:381 (ZoneControls)            |     1 |     2 | low      |
| D12 | Packed cards extend underneath the count readouts                                                          | src/react/stories/Pack.stories.tsx:90 (PackOverlay)                    |     1 |     1 | low      |
| D13 | PageDots shows the current page only visually, so assistive technology cannot tell which page is current   | src/react/stories/PageDots.tsx:17 (PageDots)                           |     3 |     1 | low      |
| D14 | Playground controls can hide the only control that restores a zone's capacity, leaving no way back         | src/react/stories/Playground.stories.tsx:100 (makeStore)               |     3 |     1 | medium   |
| D15 | PackedBoxes column controls overwrite each other's values, so setting one discards the other               | src/react/stories/Pack.stories.tsx:135 (PackedBoxes)                   |     4 |     4 | low      |
| D16 | Pack's dashed boundary grows to contain the overflow it is meant to show, so the overflow is never visible | src/react/stories/Pack.stories.tsx:194 (PackedBoxes)                   |     4 |     1 | low      |
| D17 | Story snapshots export visible canvases as root nodes that cannot be hidden                                | src/react/stories/Playground.stories.tsx:50 (makeStore)                |     4 |     1 | low      |
| D18 | Playground's pin and close buttons use glyphs as their accessible names instead of descriptive labels      | src/react/stories/Playground.stories.tsx:138 (PlaygroundPanel)         |     4 |     2 | low      |
| D19 | Dragging the only tile on a later page moves it to page one                                                | src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)              |     5 |     1 | medium   |
| D20 | The Pocket story clips the dimension labels on its small boxes                                             | src/react/stories/Pack.stories.tsx:345 (Pocket)                        |     5 |     1 | low      |
| D21 | Resizing Main smaller than its controls collapses its drop area                                            | src/react/stories/Playground.stories.tsx:54 (makeStore)                |     5 |     1 | medium   |
| D22 | Changing pages during a flowed-tile drag leaves the drop targeting the old page                            | src/react/stories/Pages.stories.tsx:46 (PageBar)                       |     6 |     2 | medium   |
| D23 | Adding a widget to a full sidebar registers a widget with no visible result                                | src/react/stories/Playground.stories.tsx:184 (addPanel)                |     6 |     1 | low      |
