# nuts.pack-scenarios: saturation

Repeated blind reviews of the area `nuts.pack-scenarios` (12 files, 930 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (14.2%); the next defect would cost about $0.40, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.40. `skulkr scour report nuts.pack-scenarios` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       11 |       13.2 |    2.2 |    13.4% |       – |
| all sources | Chao2     |        10 |       19 |        7.0 |    7.4 |    14.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                 | where                                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The TexturePacker preset omits its stated area tie-break                               | src/nuts/pack-scenarios.ts:107 (texturePackerPow2)                                |     – |     0 | low      |
| D2  | Switching a bounded pallet preset to Justified drops the floor boundary                | src/nuts/pack-scenarios.ts:80 (withStrategy)                                      |     1 |     1 | medium   |
| D3  | ownStrategy returns strategy IDs outside its declared return type                      | src/nuts/pack-scenarios.ts:75 (ownStrategy)                                       |     1 |     1 | medium   |
| D4  | packItemCount omits items declared in the root mechanics                               | src/nuts/pack-scenarios.ts:85 (packItemCount)                                     |     1 |     1 | low      |
| D5  | Unsplash keeps three columns at widths where the preset says it drops columns          | src/nuts/pack-scenarios.ts:274 (unsplashGrid)                                     |     1 |     1 | low      |
| D6  | The one-pixel-over fixture overshoots by four pixels                                   | src/nuts/pack-scenarios.ts:767 (PATHOLOGY_PRESETS)                                |     1 |     1 | low      |
| D7  | Cards in the Google Keep preset can't be reordered by dragging                         | src/nuts/pack-scenarios.ts:292 (googleKeep)                                       |     – |     0 | low      |
| D8  | The Explorer preset cannot demonstrate wrapping file names                             | src/nuts/pack-scenarios/presets/pages.ts:43 (explorerAt125)                       |     1 |     1 | low      |
| D9  | The ASCII atlas helper omits a printable character promised by its contract            | src/nuts/pack-scenarios/presets/glyphs.ts:26 (asciiGlyphBoxes)                    |     2 |     3 | low      |
| D10 | The CJK atlas grows beyond its configured texture size                                 | src/nuts/pack-scenarios/presets/glyphs.ts:73 (cjkGlyphAtlas)                      |     2 |     2 | low      |
| D11 | Switching packers forwards configuration keys the destination rejects                  | src/nuts/pack-scenarios/strategies.ts:35 (withStrategy)                           |     2 |     4 | low      |
| D12 | The pack item counter counts an inherited property as a child                          | src/nuts/pack-scenarios/strategies.ts:42 (packItemCount)                          |     2 |     3 | low      |
| D13 | The staircase fixture stops adding one outline segment per item by its sixth placement | src/nuts/pack-scenarios/pathological.ts:216 (PATHOLOGY_PRESETS, staircase-widths) |     3 |     3 | low      |
| D14 | The stb atlas ramp is 601st in source order                                            | src/nuts/pack-scenarios/presets/atlases.ts:30 (stbStripAmongTiles)                |     4 |     1 | low      |
| D15 | The power-of-two atlas attributes unavoidable empty space to the packer                | src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)                 |     4 |     1 | low      |
| D16 | Importing the story catalog builds the test-only 10,000-thumbnail fixture              | src/nuts/pack-scenarios/pathological.ts:254 (HEAVY_PRESETS)                       |     5 |     2 | low      |
| D17 | The mobile newspaper preset overstates how many modules are too wide                   | src/nuts/pack-scenarios/presets/pages.ts:27 (newspaperMobile)                     |     6 |     1 | low      |
| D18 | The Flickr preset describes a hard row-height band that its own photos cannot satisfy  | src/nuts/pack-scenarios/presets/justified.ts:21 (flickrJustified)                 |     6 |     2 | low      |
| D19 | The ASCII atlas promises stability that its masonry override cannot deliver            | src/nuts/pack-scenarios/presets/glyphs.ts:46 (sdfGlyphAtlas)                      |     7 |     1 | low      |
