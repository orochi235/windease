# nuts.grid-scenarios: saturation

Repeated blind reviews of the area `nuts.grid-scenarios` (12 files, 1222 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: D28 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr scour report nuts.grid-scenarios` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.46 |    $0.08 |     2.5 |
|   2 | codex  |        5 |   2 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.48 |    $0.12 |     2.1 |
|   3 | codex  |        5 |   0 |        8 |   3 |   2 |        9.5 |    1.5 |    11.3% | $0.42 |    $0.17 |     1.5 |
|   4 | codex  |        2 |   2 |       10 |   5 |   2 |       14.7 |    4.7 |    21.9% | $0.30 |    $0.17 |     1.4 |
|   5 | codex  |        5 |   4 |       14 |   8 |   3 |       22.5 |    8.5 |    29.3% | $0.39 |    $0.15 |     1.9 |
|   6 | codex  |        4 |   3 |       17 |  11 |   2 |       42.2 |   25.2 |    38.0% | $0.40 |    $0.14 |     2.1 |
|   7 | codex  |        5 |   2 |       19 |  11 |   4 |       32.0 |   13.0 |    30.7% | $0.31 |    $0.14 |     1.6 |
|   8 | codex  |        2 |   0 |       19 |  10 |   4 |       29.9 |   10.9 |    26.4% | $0.30 |    $0.16 |     1.4 |
|   9 | codex  |        4 |   1 |       20 |   9 |   5 |       27.2 |    7.2 |    20.8% | $0.36 |    $0.17 |     1.7 |
|  10 | codex  |        3 |   3 |       23 |  12 |   5 |       36.0 |   13.0 |    26.8% | $0.34 |    $0.16 |     1.4 |
|  11 | codex  |        2 |   2 |       25 |  14 |   5 |       42.8 |   17.8 |    30.4% | $0.41 |    $0.17 |     2.1 |
|  12 | codex  |        4 |   3 |       28 |  16 |   6 |       47.6 |   19.6 |    31.9% | $0.44 |    $0.16 |     1.9 |
|  13 | codex  |        6 |   2 |       30 |  15 |   8 |       43.0 |   13.0 |    26.0% | $0.42 |    $0.17 |     2.3 |
|  14 | codex  |        5 |   3 |       33 |  18 |   6 |       58.1 |   25.1 |    29.5% | $0.40 |    $0.16 |     2.1 |
|  15 | codex  |        4 |   2 |       35 |  19 |   7 |       59.1 |   24.1 |    29.1% | $0.45 |    $0.17 |     2.6 |
|  16 | codex  |        5 |   1 |       36 |  18 |   9 |       52.9 |   16.9 |    25.2% | $0.36 |    $0.17 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       16 |       24.7 |    8.7 |    27.0% |       – |
| all sources | Chao2     |        19 |       43 |       16.0 |   15.8 |    23.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                                                            | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The Windows 8 preset squeezes additional columns into the screen                                                             | src/nuts/grid-scenarios.ts:712 (win8-start-screen preset)                                                        |     – |     0 | medium   |
| D2  | The fragmented Android preset supplies the wrong widget to drag                                                              | src/nuts/grid-scenarios.ts:845 (android-fragmented preset)                                                       |     – |     0 | medium   |
| D3  | The full Android icon page accepts reorders that leave every icon in place                                                   | src/nuts/grid-scenarios.ts:830 (android-full-by-count preset)                                                    |     – |     0 | medium   |
| D4  | A Grafana resize can push the bottom of the dashboard past its frame                                                         | src/nuts/grid-scenarios.ts:750 (grafana-node-exporter preset)                                                    |     – |     0 | medium   |
| D5  | Serializing the grid pathology corpus removes the inputs it is meant to test                                                 | src/nuts/grid-scenarios.ts:1084 (PATHOLOGICAL)                                                                   |     – |     0 | low      |
| D6  | A partially filled Pixel workspace changes its row sizes when an app is dropped into it                                      | src/nuts/grid-scenarios.ts:155 (pixelHome)                                                                       |     – |     0 | medium   |
| D7  | Flattening the grid scenarios gives nested containers the root viewport instead of their own                                 | src/nuts/grid-scenarios.ts:1051 (presetGridScenarios)                                                            |     – |     0 | medium   |
| D8  | Excel preset freezes the sheet headers but lets cell A1 and column A scroll away                                             | src/nuts/grid-scenarios/presets/excel.ts:30 (frozenSheet)                                                        |     1 |     3 | medium   |
| D9  | Both keyboard presets give the space bar a generic panel name instead of its own label                                       | src/nuts/grid-scenarios/presets/keyboard.ts:43 (ANSI_60_ROWS)                                                    |     1 |     4 | low      |
| D10 | Dragging a Pixel icon to an empty cell drops the requested position                                                          | src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)                                                          |     1 |     3 | medium   |
| D11 | The Pixel preset's clock widget cannot be resized because it has no resize gesture                                           | src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)                                                          |     1 |     2 | low      |
| D12 | Windows 8 tiles are ordered across rows even though the preset describes column flow                                         | src/nuts/grid-scenarios/presets/windows.ts:135 (WINDOWS_START_PRESETS)                                           |     1 |     3 | medium   |
| D13 | Dock icon palettes count the outer Dock group as one of the apps                                                             | src/nuts/grid-scenarios/presets/ios.ts:26 (IOS_CSS)                                                              |     1 |     1 | low      |
| D14 | Resizing a spreadsheet row shifts cells into the wrong columns                                                               | src/nuts/grid-scenarios/presets/excel.ts:46 (frozenSheet)                                                        |     2 |     1 | medium   |
| D15 | Windows 10 Start fixtures overstate what happens to the gaps between tiles                                                   | src/nuts/grid-scenarios/presets/windows.ts:101 (WINDOWS_START_PRESETS)                                           |     2 |     1 | low      |
| D16 | Moving a Start tile from one group to another changes the height of tiles that were not moved                                | src/nuts/grid-scenarios/presets/windows.ts:18 (win10Start)                                                       |     4 |     1 | low      |
| D17 | Reordering a window can flip the left-tall Snap layout                                                                       | src/nuts/grid-scenarios/presets/windows.ts:178 (WINDOWS_SNAP_PRESETS)                                            |     4 |     2 | low      |
| D18 | Grafana panel drags on the initial dashboard cannot select a new cell                                                        | src/nuts/grid-scenarios/presets/grafana.ts:46 (GRAFANA_PRESETS)                                                  |     5 |     1 | medium   |
| D19 | Grafana row headers show a collapse chevron that does nothing                                                                | src/nuts/grid-scenarios/presets/grafana.ts:19 (GRAFANA_CSS)                                                      |     5 |     3 | low      |
| D20 | Launchpad draws its icons smaller than the preset specifies                                                                  | src/nuts/grid-scenarios/presets/launchpad.ts:77 (LAUNCHPAD_CSS)                                                  |     5 |     2 | low      |
| D21 | The fragmented Pixel page accepts a widget dropped at the edge by shrinking it                                               | src/nuts/grid-scenarios/presets/pixel.ts:187 (PIXEL_PRESETS)                                                     |     5 |     2 | medium   |
| D22 | Grafana's full-width row headers clip the row title and its drag handle                                                      | src/nuts/grid-scenarios/presets/grafana.ts:18 (GRAFANA_CSS)                                                      |     6 |     1 | low      |
| D23 | Reordering a window in a Windows 11 Snap layout can make that window disappear                                               | src/nuts/grid-scenarios/presets/windows.ts:178 (WINDOWS_SNAP_PRESETS)                                            |     6 |     2 | medium   |
| D24 | Touching an iOS or Pixel icon starts a drag at once instead of after the long-press hold the preset describes                | src/nuts/grid-scenarios/presets/ios.ts:58 (IOS_PRESETS), src/nuts/grid-scenarios/presets/pixel.ts:68 (pixelHome) |     6 |     1 | low      |
| D25 | The Excel preset shows internal node IDs in the row-number column instead of row numbers                                     | src/nuts/grid-scenarios/presets/excel.ts:35 (frozenSheet)                                                        |     7 |     3 | low      |
| D26 | Windows 11 Snap window titles are drawn white on a light title bar, so they are unreadable                                   | src/nuts/grid-scenarios/presets/windows.ts:88 (WIN11_SNAP_CSS)                                                   |     7 |     1 | low      |
| D27 | Flattening the grid scenarios leaves out all three Launchpad app grids                                                       | src/nuts/grid-scenarios/presets/index.ts:41 (gridContainerIds)                                                   |     9 |     1 | medium   |
| D28 | Extracting the Launchpad grids can hide a placement failure on the first page                                                | src/nuts/grid-scenarios/presets/index.ts:69 (presetGridScenarios)                                                |    10 |     5 | medium   |
| D29 | Windows 10 Start accepts more rows of tiles than its group can display                                                       | src/nuts/grid-scenarios/presets/windows.ts:19 (win10Start)                                                       |    10 |     4 | medium   |
| D30 | Windows 8 Start tiles have no resize interaction, so they cannot be resized                                                  | src/nuts/grid-scenarios/presets/windows.ts:142 (WINDOWS_START_PRESETS)                                           |    10 |     1 | low      |
| D31 | Launchpad leaves all spare vertical space below its app rows instead of distributing it                                      | src/nuts/grid-scenarios/presets/launchpad.ts:39 (launchpad)                                                      |    11 |     1 | low      |
| D32 | Grid scenario extraction discards a preset's saved page selection                                                            | src/nuts/grid-scenarios/presets/index.ts:60 (presetGridScenarios)                                                |    11 |     3 | medium   |
| D33 | Periodic-table elements listed individually do not get their category colors                                                 | src/nuts/grid-scenarios/presets/periodic-table.ts:81 (periodicTable)                                             |    12 |     1 | medium   |
| D34 | Pixel app icons can be resized into multi-cell tiles, though app icons should stay one cell                                  | src/nuts/grid-scenarios/presets/pixel.ts:71 (pixelHome)                                                          |    12 |     1 | medium   |
| D35 | Grafana row headers can be resized out of their full-width bands                                                             | src/nuts/grid-scenarios/presets/grafana.ts:60 (GRAFANA_PRESETS)                                                  |    12 |     2 | medium   |
| D36 | Left and right modifier keys on the keyboard preset expose identical accessible names, so the two sides cannot be told apart | src/nuts/grid-scenarios/presets/keyboard.ts:67 (keyboard)                                                        |    13 |     1 | low      |
| D37 | Windows 8 tile background colors give small white tile labels too little contrast to read                                    | src/nuts/grid-scenarios/presets/windows.ts:83 (WIN8_CSS)                                                         |    13 |     1 | low      |
| D38 | The Periodic table story cannot perform the cell-drop example given in the README                                            | src/nuts/grid-scenarios/presets/periodic-table.ts:54 (periodicTable)                                             |    14 |     1 | medium   |
| D39 | Dragging a Grafana panel near the right edge narrows it without any notice instead of rejecting or clamping the move         | src/nuts/grid-scenarios/presets/grafana.ts:51 (GRAFANA_PRESETS)                                                  |    14 |     2 | medium   |
| D40 | In the full-by-count Pixel preset, removing one icon shifts icons that were not touched                                      | src/nuts/grid-scenarios/presets/pixel.ts:187 (PIXEL_PRESETS)                                                     |    14 |     2 | medium   |
| D41 | Reordering Dock apps leaves the visible icons in the same order                                                              | src/nuts/grid-scenarios/presets/ios.ts:26 (IOS_CSS)                                                              |    15 |     2 | low      |
| D42 | The full-by-cells Pixel page accepts icon reorders that leave the icon in place                                              | src/nuts/grid-scenarios/presets/pixel.ts:159 (PIXEL_PRESETS)                                                     |    15 |     1 | medium   |
| D43 | After a resize, the Pixel Weather widget's title still shows its original dimensions                                         | src/nuts/grid-scenarios/presets/pixel.ts:114 (pixelHome)                                                         |    16 |     1 | low      |
