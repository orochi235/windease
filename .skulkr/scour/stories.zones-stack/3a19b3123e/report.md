# stories.zones-stack: saturation

Repeated blind reviews of the area `stories.zones-stack` (10 files, 1557 lines) at the frozen commit
`3a19b3123e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D35 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report stories.zones-stack` rewrites this file from the ledger.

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
|   8 | codex  |        3 |   2 |       25 |  11 |   6 |       33.8 |    8.8 |    19.8% | $0.51 |    $0.14 |     2.6 |
|   9 | codex  |        5 |   3 |       28 |  13 |   6 |       40.5 |   12.5 |    22.0% | $0.45 |    $0.14 |     2.7 |
|  10 | codex  |        5 |   4 |       32 |  17 |   6 |       53.7 |   21.7 |    27.2% | $0.54 |    $0.14 |     3.1 |
|  11 | codex  |        4 |   2 |       34 |  18 |   7 |       55.0 |   21.0 |    26.9% | $0.48 |    $0.15 |     2.5 |
|  12 | codex  |        5 |   5 |       39 |  23 |   7 |       73.6 |   34.6 |    32.5% | $0.51 |    $0.14 |     3.1 |
|  13 | codex  |        4 |   3 |       42 |  25 |   8 |       78.1 |   36.1 |    33.4% | $0.46 |    $0.14 |     2.8 |
|  14 | codex  |        3 |   1 |       43 |  25 |   8 |       79.3 |   36.3 |    32.2% | $0.35 |    $0.15 |     2.0 |
|  15 | codex  |        4 |   0 |       43 |  21 |  12 |       60.2 |   17.2 |    24.9% | $0.41 |    $0.16 |     2.1 |
|  16 | codex  |        5 |   3 |       46 |  24 |  11 |       70.5 |   24.5 |    27.3% | $0.58 |    $0.16 |     3.2 |
|  17 | codex  |        4 |   3 |       49 |  27 |  10 |       83.3 |   34.3 |    29.7% | $0.46 |    $0.16 |     3.4 |
|  18 | codex  |        4 |   0 |       49 |  26 |   9 |       84.5 |   35.5 |    27.5% | $0.44 |    $0.17 |     4.4 |
|  19 | codex  |        4 |   1 |       50 |  26 |   9 |       85.6 |   35.6 |    26.4% | $0.41 |    $0.17 |     4.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         8 |       16 |       30.0 |   14.0 |    22.6% |       – |
| all sources | Chao2     |        19 |       50 |       19.0 |   35.6 |    26.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Playground's Snapshot button produces JSON that deserialize rejects                                                          | src/react/stories/Playground.stories.tsx:410 (serializeSafely)         |     1 |     3 | medium   |
| D2  | Playground's Pin button throws after pinning is disabled                                                                     | src/react/stories/Playground.stories.tsx:207 (Playground)              |     1 |     3 | medium   |
| D3  | Recursive Split leaves its store exposed after the story unmounts                                                            | src/react/stories/RecursiveSplit.stories.tsx:65 (SplitResize)          |     1 |     3 | low      |
| D4  | Playground leaves its store exposed after the story unmounts                                                                 | src/react/stories/Playground.stories.tsx:130 (Playground)              |     1 |     2 | low      |
| D5  | Playground can crash when users combine its grid capacity controls                                                           | src/react/stories/Playground.stories.tsx:338 (ZoneControls)            |     1 |     3 | medium   |
| D6  | Playground leaves the Main–Dock and Sidebar resize seams inoperable                                                          | src/react/stories/Playground.stories.tsx:170 (Playground group chrome) |     1 |     3 | medium   |
| D7  | Playground lets a panel become a sibling of the demo zones                                                                   | src/react/stories/Playground.stories.tsx:271 (Playground)              |     1 |     1 | medium   |
| D8  | Parallel Zones lets keyboard transfers bypass its four-panel limit                                                           | src/react/stories/ParallelZonesDnd.stories.tsx:77 (ZoneShell)          |     1 |     3 | medium   |
| D9  | Flowed Pages inserts after a tile when dropped on its right half                                                             | src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)              |     1 |     3 | low      |
| D10 | Paged Grid loses its second drop row when the last card in that row leaves                                                   | src/react/stories/PagedGrid.stories.tsx:47 (makeBoard)                 |     1 |     2 | medium   |
| D11 | Playground accepts row and maximum-column edits that its layout ignores                                                      | src/react/stories/Playground.stories.tsx:381 (ZoneControls)            |     1 |     2 | low      |
| D12 | Packed cards extend underneath the count readouts                                                                            | src/react/stories/Pack.stories.tsx:90 (PackOverlay)                    |     1 |     1 | low      |
| D13 | PageDots shows the current page only visually, so assistive technology cannot tell which page is current                     | src/react/stories/PageDots.tsx:17 (PageDots)                           |     3 |     1 | low      |
| D14 | Playground controls can hide the only control that restores a zone's capacity, leaving no way back                           | src/react/stories/Playground.stories.tsx:100 (makeStore)               |     3 |     1 | medium   |
| D15 | PackedBoxes column controls overwrite each other's values, so setting one discards the other                                 | src/react/stories/Pack.stories.tsx:135 (PackedBoxes)                   |     4 |     4 | low      |
| D16 | Pack's dashed boundary grows to contain the overflow it is meant to show, so the overflow is never visible                   | src/react/stories/Pack.stories.tsx:194 (PackedBoxes)                   |     4 |     1 | low      |
| D17 | Story snapshots export visible canvases as root nodes that cannot be hidden                                                  | src/react/stories/Playground.stories.tsx:50 (makeStore)                |     4 |     1 | low      |
| D18 | Playground's pin and close buttons use glyphs as their accessible names instead of descriptive labels                        | src/react/stories/Playground.stories.tsx:138 (PlaygroundPanel)         |     4 |     2 | low      |
| D19 | Dragging the only tile on a later page moves it to page one                                                                  | src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)              |     5 |     1 | medium   |
| D20 | The Pocket story clips the dimension labels on its small boxes                                                               | src/react/stories/Pack.stories.tsx:345 (Pocket)                        |     5 |     1 | low      |
| D21 | Resizing Main smaller than its controls collapses its drop area                                                              | src/react/stories/Playground.stories.tsx:54 (makeStore)                |     5 |     1 | medium   |
| D22 | Changing pages during a flowed-tile drag leaves the drop targeting the old page                                              | src/react/stories/Pages.stories.tsx:46 (PageBar)                       |     6 |     2 | medium   |
| D23 | Adding a widget to a full sidebar registers a widget with no visible result                                                  | src/react/stories/Playground.stories.tsx:184 (addPanel)                |     6 |     5 | medium   |
| D24 | The pocket label is drawn over a pocketed box's dimension text and hides it                                                  | src/react/stories/Pack.stories.tsx:293 (PocketOverlay)                 |     8 |     2 | low      |
| D25 | The page keyboard shortcuts cancel an active drag even when the page cannot change (already on the first or last page)       | src/react/stories/Pages.stories.tsx:58 (PageBar)                       |     8 |     1 | low      |
| D26 | A drop on an occupied cell or a gutter silently inserts the card into a different cell                                       | src/react/stories/PagedGrid.stories.tsx:46 (makeBoard)                 |     9 |     1 | medium   |
| D27 | An incoming desktop window can cover another window's page menu                                                              | src/react/stories/Pages.stories.tsx:93 (makeDesktops)                  |     9 |     1 | medium   |
| D28 | A Playground snapshot records the Sidebar's strip layout as a stack                                                          | src/react/stories/Playground.stories.tsx:81 (makeStore)                |     9 |     1 | medium   |
| D29 | On a narrow touch screen the paged-grid demo cannot drag a card from the inbox to the rightmost column                       | src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)                 |    10 |     1 | medium   |
| D30 | The desktop page keyboard shortcut listens globally and captures keys pressed outside its own story                          | src/react/stories/Pages.stories.tsx:52 (PageBar)                       |    10 |     2 | low      |
| D31 | The column count control accepts more columns and gaps than the viewport can fit                                             | src/react/stories/Pack.stories.tsx:250 (PackedBoxes.argTypes)          |    10 |     1 | low      |
| D32 | Main's fixed minimum size pushes Dock out of view when the Playground canvas is short                                        | src/react/stories/Playground.stories.tsx:74 (makeStore)                |    10 |     1 | medium   |
| D33 | The flowed grid rejects every drop on a page that holds only one tile                                                        | src/react/stories/Pages.stories.tsx:209 (beforeTileUnder)              |    11 |     1 | low      |
| D34 | The paged grid accepts a card dropped on the page switcher                                                                   | src/react/stories/PagedGrid.stories.tsx:46 (makeBoard)                 |    11 |     1 | medium   |
| D35 | Main's add button keeps creating panels after the grid reaches its item cap, and the new panels never appear                 | src/react/stories/Playground.stories.tsx:212 (addPanel)                |    12 |     5 | medium   |
| D36 | On mobile, the paged grid squeezes inbox cards so narrow that their labels disappear                                         | src/react/stories/PagedGrid.stories.tsx:57 (makeBoard)                 |    12 |     3 | medium   |
| D37 | The Playground gutter can shrink the Dock until there is no room left for its tools                                          | src/react/stories/Playground.stories.tsx:92 (makeStore)                |    12 |     4 | medium   |
| D38 | Dropping a flowed tile on the page switcher moves the tile to the end of the current page                                    | src/react/stories/Pages.stories.tsx:241 (beforeTileUnder)              |    12 |     3 | medium   |
| D39 | Pack's rotation marker covers part of the dimension label it annotates                                                       | src/react/stories/Pack.stories.tsx:91 (PackOverlay)                    |    12 |     1 | low      |
| D40 | The Pocket readout points to the wrong outline                                                                               | src/react/stories/Pack.stories.tsx:321 (PocketOverlay)                 |    13 |     1 | low      |
| D41 | Page keyboard shortcuts stop working right after a tile is added in the Flowed story                                         | src/react/stories/Pages.stories.tsx:267 (Flowed)                       |    13 |     3 | low      |
| D42 | On a narrow phone, a drag cannot reach both parallel zones                                                                   | src/react/stories/ParallelZonesDnd.stories.tsx:126 (DragBetween)       |    13 |     2 | medium   |
| D43 | Sending a window to another desktop drops keyboard focus out of the story                                                    | src/react/stories/Pages.stories.tsx:90 (PageSelect)                    |    14 |     3 | medium   |
| D44 | Count mode rejects column counts that would fit when columns take fractional widths                                          | src/react/stories/Pack.stories.tsx:148 (PackedBoxes)                   |    16 |     1 | low      |
| D45 | On phones, cards returned to the inbox overflow and spill over the board                                                     | src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)                 |    16 |     1 | medium   |
| D46 | Switching pages with the page buttons leaves a flowed-tile drag active                                                       | src/react/stories/Pages.stories.tsx:278 (Flowed)                       |    16 |     1 | medium   |
| D47 | The column-limit notice in PackedBoxes is drawn over the placement readout                                                   | src/react/stories/Pack.stories.tsx:231 (PackedBoxes)                   |    17 |     1 | low      |
| D48 | Flowed tiles are named by their position rather than by the number drawn on them, so the name and the visible label disagree | src/react/stories/Pages.stories.tsx:223 (addTile)                      |    17 |     1 | low      |
| D49 | The horizontal Playground gutter can resize Main or Sidebar so small that their controls can no longer be used               | src/react/stories/Playground.stories.tsx:81 (makeStore)                |    17 |     2 | medium   |
| D50 | The paged grid can put its rightmost drop cells outside the Ladle story pane, so they cannot be reached as drop targets      | src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)                 |    19 |     1 | medium   |
