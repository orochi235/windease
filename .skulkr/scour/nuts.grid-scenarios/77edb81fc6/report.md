# nuts.grid-scenarios: saturation

Repeated blind reviews of the area `nuts.grid-scenarios` (12 files, 1222 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (11.9%). The next defect should cost about $0.46. `skulkr scour report nuts.grid-scenarios` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.46 |    $0.08 |     2.5 |
|   2 | codex  |        5 |   2 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.48 |    $0.12 |     2.1 |
|   3 | codex  |        5 |   0 |        8 |   3 |   2 |        9.5 |    1.5 |    11.3% | $0.42 |    $0.17 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       15 |       17.1 |    2.1 |    11.9% |       – |
| all sources | Chao2     |         6 |       15 |        3.0 |    2.1 |    11.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                       | where                                                                  | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | The Windows 8 preset squeezes additional columns into the screen                             | src/nuts/grid-scenarios.ts:712 (win8-start-screen preset)              |     – |     0 | medium   |
| D2  | The fragmented Android preset supplies the wrong widget to drag                              | src/nuts/grid-scenarios.ts:845 (android-fragmented preset)             |     – |     0 | medium   |
| D3  | The full Android icon page accepts reorders that leave every icon in place                   | src/nuts/grid-scenarios.ts:830 (android-full-by-count preset)          |     – |     0 | medium   |
| D4  | A Grafana resize can push the bottom of the dashboard past its frame                         | src/nuts/grid-scenarios.ts:750 (grafana-node-exporter preset)          |     – |     0 | medium   |
| D5  | Serializing the grid pathology corpus removes the inputs it is meant to test                 | src/nuts/grid-scenarios.ts:1084 (PATHOLOGICAL)                         |     – |     0 | low      |
| D6  | A partially filled Pixel workspace changes its row sizes when an app is dropped into it      | src/nuts/grid-scenarios.ts:155 (pixelHome)                             |     – |     0 | medium   |
| D7  | Flattening the grid scenarios gives nested containers the root viewport instead of their own | src/nuts/grid-scenarios.ts:1051 (presetGridScenarios)                  |     – |     0 | medium   |
| D8  | Excel preset freezes the sheet headers but lets cell A1 and column A scroll away             | src/nuts/grid-scenarios/presets/excel.ts:30 (frozenSheet)              |     1 |     3 | medium   |
| D9  | Both keyboard presets give the space bar a generic panel name instead of its own label       | src/nuts/grid-scenarios/presets/keyboard.ts:43 (ANSI_60_ROWS)          |     1 |     3 | low      |
| D10 | Dragging a Pixel icon to an empty cell drops the requested position                          | src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)                |     1 |     3 | medium   |
| D11 | The Pixel preset's clock widget cannot be resized because it has no resize gesture           | src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)                |     1 |     2 | low      |
| D12 | Windows 8 tiles are ordered across rows even though the preset describes column flow         | src/nuts/grid-scenarios/presets/windows.ts:135 (WINDOWS_START_PRESETS) |     1 |     2 | low      |
| D13 | Dock icon palettes count the outer Dock group as one of the apps                             | src/nuts/grid-scenarios/presets/ios.ts:26 (IOS_CSS)                    |     1 |     1 | low      |
| D14 | Resizing a spreadsheet row shifts cells into the wrong columns                               | src/nuts/grid-scenarios/presets/excel.ts:46 (frozenSheet)              |     2 |     1 | medium   |
| D15 | Windows 10 Start fixtures overstate what happens to the gaps between tiles                   | src/nuts/grid-scenarios/presets/windows.ts:101 (WINDOWS_START_PRESETS) |     2 |     1 | low      |
