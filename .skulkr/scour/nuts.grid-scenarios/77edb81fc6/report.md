# nuts.grid-scenarios: saturation

Repeated blind reviews of the area `nuts.grid-scenarios` (12 files, 1222 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.7%). The next defect should cost about $0.27. `skulkr scour report nuts.grid-scenarios` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       20.7 |    6.7 |    30.3% |       – |
| all sources | Chao2     |        12 |       27 |        9.0 |    6.9 |    18.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                        | where                                                                                                            | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The Windows 8 preset squeezes additional columns into the screen                                              | src/nuts/grid-scenarios.ts:712 (win8-start-screen preset)                                                        |     – |     0 | medium   |
| D2  | The fragmented Android preset supplies the wrong widget to drag                                               | src/nuts/grid-scenarios.ts:845 (android-fragmented preset)                                                       |     – |     0 | medium   |
| D3  | The full Android icon page accepts reorders that leave every icon in place                                    | src/nuts/grid-scenarios.ts:830 (android-full-by-count preset)                                                    |     – |     0 | medium   |
| D4  | A Grafana resize can push the bottom of the dashboard past its frame                                          | src/nuts/grid-scenarios.ts:750 (grafana-node-exporter preset)                                                    |     – |     0 | medium   |
| D5  | Serializing the grid pathology corpus removes the inputs it is meant to test                                  | src/nuts/grid-scenarios.ts:1084 (PATHOLOGICAL)                                                                   |     – |     0 | low      |
| D6  | A partially filled Pixel workspace changes its row sizes when an app is dropped into it                       | src/nuts/grid-scenarios.ts:155 (pixelHome)                                                                       |     – |     0 | medium   |
| D7  | Flattening the grid scenarios gives nested containers the root viewport instead of their own                  | src/nuts/grid-scenarios.ts:1051 (presetGridScenarios)                                                            |     – |     0 | medium   |
| D8  | Excel preset freezes the sheet headers but lets cell A1 and column A scroll away                              | src/nuts/grid-scenarios/presets/excel.ts:30 (frozenSheet)                                                        |     1 |     3 | medium   |
| D9  | Both keyboard presets give the space bar a generic panel name instead of its own label                        | src/nuts/grid-scenarios/presets/keyboard.ts:43 (ANSI_60_ROWS)                                                    |     1 |     4 | low      |
| D10 | Dragging a Pixel icon to an empty cell drops the requested position                                           | src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)                                                          |     1 |     3 | medium   |
| D11 | The Pixel preset's clock widget cannot be resized because it has no resize gesture                            | src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)                                                          |     1 |     2 | low      |
| D12 | Windows 8 tiles are ordered across rows even though the preset describes column flow                          | src/nuts/grid-scenarios/presets/windows.ts:135 (WINDOWS_START_PRESETS)                                           |     1 |     3 | medium   |
| D13 | Dock icon palettes count the outer Dock group as one of the apps                                              | src/nuts/grid-scenarios/presets/ios.ts:26 (IOS_CSS)                                                              |     1 |     1 | low      |
| D14 | Resizing a spreadsheet row shifts cells into the wrong columns                                                | src/nuts/grid-scenarios/presets/excel.ts:46 (frozenSheet)                                                        |     2 |     1 | medium   |
| D15 | Windows 10 Start fixtures overstate what happens to the gaps between tiles                                    | src/nuts/grid-scenarios/presets/windows.ts:101 (WINDOWS_START_PRESETS)                                           |     2 |     1 | low      |
| D16 | Moving a Start tile from one group to another changes the height of tiles that were not moved                 | src/nuts/grid-scenarios/presets/windows.ts:18 (win10Start)                                                       |     4 |     1 | low      |
| D17 | Reordering a window can flip the left-tall Snap layout                                                        | src/nuts/grid-scenarios/presets/windows.ts:178 (WINDOWS_SNAP_PRESETS)                                            |     4 |     2 | low      |
| D18 | Grafana panel drags on the initial dashboard cannot select a new cell                                         | src/nuts/grid-scenarios/presets/grafana.ts:46 (GRAFANA_PRESETS)                                                  |     5 |     1 | medium   |
| D19 | Grafana row headers show a collapse chevron that does nothing                                                 | src/nuts/grid-scenarios/presets/grafana.ts:19 (GRAFANA_CSS)                                                      |     5 |     3 | low      |
| D20 | Launchpad draws its icons smaller than the preset specifies                                                   | src/nuts/grid-scenarios/presets/launchpad.ts:77 (LAUNCHPAD_CSS)                                                  |     5 |     2 | low      |
| D21 | The fragmented Pixel page accepts a widget dropped at the edge by shrinking it                                | src/nuts/grid-scenarios/presets/pixel.ts:187 (PIXEL_PRESETS)                                                     |     5 |     2 | medium   |
| D22 | Grafana's full-width row headers clip the row title and its drag handle                                       | src/nuts/grid-scenarios/presets/grafana.ts:18 (GRAFANA_CSS)                                                      |     6 |     1 | low      |
| D23 | Reordering a window in a Windows 11 Snap layout can make that window disappear                                | src/nuts/grid-scenarios/presets/windows.ts:178 (WINDOWS_SNAP_PRESETS)                                            |     6 |     2 | medium   |
| D24 | Touching an iOS or Pixel icon starts a drag at once instead of after the long-press hold the preset describes | src/nuts/grid-scenarios/presets/ios.ts:58 (IOS_PRESETS), src/nuts/grid-scenarios/presets/pixel.ts:68 (pixelHome) |     6 |     1 | low      |
| D25 | The Excel preset shows internal node IDs in the row-number column instead of row numbers                      | src/nuts/grid-scenarios/presets/excel.ts:35 (frozenSheet)                                                        |     7 |     3 | low      |
| D26 | Windows 11 Snap window titles are drawn white on a light title bar, so they are unreadable                    | src/nuts/grid-scenarios/presets/windows.ts:88 (WIN11_SNAP_CSS)                                                   |     7 |     1 | low      |
| D27 | Flattening the grid scenarios leaves out all three Launchpad app grids                                        | src/nuts/grid-scenarios/presets/index.ts:41 (gridContainerIds)                                                   |     9 |     1 | medium   |
