# nuts.pack-scenarios: saturation

Repeated blind reviews of the area `nuts.pack-scenarios` (12 files, 930 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (10.2%); the next defect would cost about $0.42, over the limit of $0.33 (4× the $0.08 going rate). The next defect should cost about $0.42. `skulkr scour report nuts.pack-scenarios` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   1 |        6 |   6 |   0 |          – |      – |        – | $0.28 |    $0.05 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        8 |       10.3 |    2.3 |    10.2% |       – |
| all sources | Chao2     |         4 |        8 |        1.0 |    2.3 |    10.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                       | first | codex | severity |
|-----|-------------------------------------------------------------------------------|-------------------------------------------------------------|------:|------:|----------|
| D1  | The TexturePacker preset omits its stated area tie-break                      | src/nuts/pack-scenarios.ts:107 (texturePackerPow2)          |     – |     0 | low      |
| D2  | Switching a bounded pallet preset to Justified drops the floor boundary       | src/nuts/pack-scenarios.ts:80 (withStrategy)                |     1 |     1 | medium   |
| D3  | ownStrategy returns strategy IDs outside its declared return type             | src/nuts/pack-scenarios.ts:75 (ownStrategy)                 |     1 |     1 | medium   |
| D4  | packItemCount omits items declared in the root mechanics                      | src/nuts/pack-scenarios.ts:85 (packItemCount)               |     1 |     1 | low      |
| D5  | Unsplash keeps three columns at widths where the preset says it drops columns | src/nuts/pack-scenarios.ts:274 (unsplashGrid)               |     1 |     1 | low      |
| D6  | The one-pixel-over fixture overshoots by four pixels                          | src/nuts/pack-scenarios.ts:767 (PATHOLOGY_PRESETS)          |     1 |     1 | low      |
| D7  | Cards in the Google Keep preset can't be reordered by dragging                | src/nuts/pack-scenarios.ts:292 (googleKeep)                 |     – |     0 | low      |
| D8  | The Explorer preset cannot demonstrate wrapping file names                    | src/nuts/pack-scenarios/presets/pages.ts:43 (explorerAt125) |     1 |     1 | low      |
