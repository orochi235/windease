# nuts.pack-scenarios: saturation

Repeated blind reviews of the area `nuts.pack-scenarios` (14 files, 930 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: D28 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.59. `skulkr ledger report nuts.pack-scenarios` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   1 |        6 |   6 |   0 |          – |      – |        – | $0.28 |    $0.05 |     1.3 |
|   2 | codex  |        4 |   4 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.37 |    $0.07 |     1.8 |
|   3 | codex  |        3 |   1 |       11 |   9 |   2 |       24.5 |   13.5 |    56.6% | $0.28 |    $0.08 |     1.3 |
|   4 | codex  |        5 |   2 |       13 |   9 |   3 |       23.1 |   10.1 |    40.9% | $0.38 |    $0.10 |     2.2 |
|   5 | codex  |        4 |   1 |       14 |  10 |   0 |       50.0 |   36.0 |    43.1% | $0.33 |    $0.12 |     1.6 |
|   6 | codex  |        3 |   2 |       16 |  11 |   1 |       38.9 |   22.9 |    42.5% | $0.33 |    $0.12 |     1.4 |
|   7 | codex  |        4 |   1 |       17 |  10 |   3 |       31.3 |   14.3 |    31.3% | $0.33 |    $0.14 |     1.5 |
|   8 | codex  |        2 |   2 |       19 |  12 |   3 |       40.0 |   21.0 |    36.1% | $0.33 |    $0.14 |     1.7 |
|   9 | codex  |        5 |   3 |       22 |  13 |   5 |       37.0 |   15.0 |    32.9% | $0.38 |    $0.14 |     1.9 |
|  10 | codex  |        2 |   1 |       23 |  14 |   4 |       45.0 |   22.1 |    34.6% | $0.34 |    $0.15 |     1.6 |
|  11 | codex  |        3 |   1 |       24 |  14 |   4 |       46.3 |   22.3 |    32.3% | $0.35 |    $0.15 |     1.5 |
|  12 | codex  |        3 |   0 |       24 |  13 |   4 |       43.4 |   19.4 |    28.0% | $0.34 |    $0.17 |     1.8 |
|  13 | codex  |        2 |   0 |       24 |  13 |   4 |       43.5 |   19.5 |    26.9% | $0.27 |    $0.18 |     1.0 |
|  14 | codex  |        4 |   1 |       25 |  14 |   4 |       47.8 |   22.8 |    26.8% | $0.38 |    $0.19 |     3.4 |
|  15 | codex  |        2 |   2 |       27 |  16 |   4 |       56.9 |   29.9 |    29.7% | $0.40 |    $0.19 |     2.6 |
|  16 | codex  |        2 |   1 |       28 |  16 |   5 |       52.0 |   24.0 |    28.4% | $0.36 |    $0.20 |     1.8 |
|  17 | codex  |        2 |   2 |       30 |  18 |   5 |       60.5 |   30.5 |    31.1% | $0.43 |    $0.20 |     2.3 |
|  18 | codex  |        1 |   0 |       30 |  18 |   4 |       68.3 |   38.3 |    30.8% | $0.39 |    $0.21 |     1.8 |
|  19 | codex  |        1 |   0 |       30 |  18 |   4 |       68.4 |   38.4 |    30.3% | $0.37 |    $0.22 |     1.5 |
|  20 | codex  |        1 |   0 |       30 |  18 |   4 |       68.5 |   38.5 |    29.8% | $0.33 |    $0.23 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        5 |       10.0 |    5.0 |    39.2% |       – |
| all sources | Chao2     |        23 |       32 |       20.0 |   26.9 |    19.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The TexturePacker preset omits its stated area tie-break                                                            | src/nuts/pack-scenarios.ts:107 (texturePackerPow2)                                |     – |     0 | low      |
| D2  | Switching a bounded pallet preset to Justified drops the floor boundary                                             | src/nuts/pack-scenarios.ts:80 (withStrategy)                                      |     1 |     1 | medium   |
| D3  | ownStrategy returns strategy IDs outside its declared return type                                                   | src/nuts/pack-scenarios.ts:75 (ownStrategy)                                       |     1 |     1 | medium   |
| D4  | packItemCount omits items declared in the root mechanics                                                            | src/nuts/pack-scenarios.ts:85 (packItemCount)                                     |     1 |     1 | low      |
| D5  | Unsplash keeps three columns at widths where the preset says it drops columns                                       | src/nuts/pack-scenarios.ts:274 (unsplashGrid)                                     |     1 |     1 | low      |
| D6  | The one-pixel-over fixture overshoots by four pixels                                                                | src/nuts/pack-scenarios.ts:767 (PATHOLOGY_PRESETS)                                |     1 |     1 | low      |
| D7  | Cards in the Google Keep preset can't be reordered by dragging                                                      | src/nuts/pack-scenarios.ts:292 (googleKeep)                                       |     – |     0 | low      |
| D8  | The Explorer preset cannot demonstrate wrapping file names                                                          | src/nuts/pack-scenarios/presets/pages.ts:43 (explorerAt125)                       |     1 |     1 | low      |
| D9  | The ASCII atlas helper omits a printable character promised by its contract                                         | src/nuts/pack-scenarios/presets/glyphs.ts:26 (asciiGlyphBoxes)                    |     2 |     3 | low      |
| D10 | The CJK atlas grows beyond its configured texture size                                                              | src/nuts/pack-scenarios/presets/glyphs.ts:73 (cjkGlyphAtlas)                      |     2 |     2 | low      |
| D11 | Switching packers forwards configuration keys the destination rejects                                               | src/nuts/pack-scenarios/strategies.ts:35 (withStrategy)                           |     2 |     4 | low      |
| D12 | The pack item counter counts an inherited property as a child                                                       | src/nuts/pack-scenarios/strategies.ts:42 (packItemCount)                          |     2 |     3 | low      |
| D13 | The staircase fixture stops adding one outline segment per item by its sixth placement                              | src/nuts/pack-scenarios/pathological.ts:216 (PATHOLOGY_PRESETS, staircase-widths) |     3 |     3 | low      |
| D14 | The stb atlas ramp is 601st in source order                                                                         | src/nuts/pack-scenarios/presets/atlases.ts:30 (stbStripAmongTiles)                |     4 |     1 | low      |
| D15 | The power-of-two atlas attributes unavoidable empty space to the packer                                             | src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)                 |     4 |     1 | low      |
| D16 | Importing the story catalog builds the test-only 10,000-thumbnail fixture                                           | src/nuts/pack-scenarios/pathological.ts:254 (HEAVY_PRESETS)                       |     5 |     2 | low      |
| D17 | The mobile newspaper preset overstates how many modules are too wide                                                | src/nuts/pack-scenarios/presets/pages.ts:27 (newspaperMobile)                     |     6 |     1 | low      |
| D18 | The Flickr preset describes a hard row-height band that its own photos cannot satisfy                               | src/nuts/pack-scenarios/presets/justified.ts:21 (flickrJustified)                 |     6 |     2 | low      |
| D19 | The ASCII atlas promises stability that its masonry override cannot deliver                                         | src/nuts/pack-scenarios/presets/glyphs.ts:46 (sdfGlyphAtlas)                      |     7 |     1 | low      |
| D20 | Strategy overrides carry the outgoing strategy's state into the new scenario                                        | src/nuts/pack-scenarios/strategies.ts:41 (withStrategy)                           |     8 |     5 | low      |
| D21 | The van story describes a shelf disadvantage its preset does not demonstrate                                        | src/nuts/pack-scenarios/presets/cargo.ts:62 (vanLoad)                             |     8 |     5 | low      |
| D22 | The 10,000-thumbnail fixture advertises a frame budget its regression check does not enforce                        | src/nuts/pack-scenarios/heavy.ts:10 (tenThousand)                                 |     9 |     1 | low      |
| D23 | The TexturePacker preset calls occupied-bounds density sheet utilization                                            | src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)                 |     9 |     5 | low      |
| D24 | The Pinterest spotlight is wider than the full-bleed module described by the preset                                 | src/nuts/pack-scenarios/presets/feeds.ts:13 (pinterestFeed)                       |     9 |     1 | low      |
| D25 | Strategy overrides carry across config values the destination strategy rejects                                      | src/nuts/pack-scenarios/strategies.ts:46 (withStrategy)                           |    10 |     2 | low      |
| D26 | The justified override changes the physical size of cargo                                                           | src/nuts/pack-scenarios/strategies.ts:38 (withStrategy)                           |    11 |     1 | medium   |
| D27 | packItemCount counts hidden children that the packer never receives                                                 | src/nuts/pack-scenarios/strategies.ts:54 (packItemCount)                          |    14 |     1 | low      |
| D28 | Switching to column retains config the destination ignores                                                          | src/nuts/pack-scenarios/strategies.ts:45 (withStrategy)                           |    15 |     5 | low      |
| D29 | Switching a strict cell-drop preset to a packer can refuse every drop                                               | src/nuts/pack-scenarios/strategies.ts:45 (withStrategy)                           |    15 |     1 | medium   |
| D30 | Importing the documented tree presets through the index's ALL_PRESETS re-export builds the 10,000-thumbnail fixture | src/nuts/pack-scenarios/index.ts:1 (ALL_PRESETS re-export)                        |    16 |     1 | low      |
| D31 | Google Keep cards capture touch swipes needed to scroll the notes                                                   | src/nuts/pack-scenarios/presets/feeds.ts:69 (googleKeep)                          |    17 |     1 | medium   |
| D32 | Settings rows display disclosure chevrons without a disclosure action                                               | src/nuts/pack-scenarios/pathological.ts:36 (SETTINGS_CSS)                         |    17 |     1 | low      |
