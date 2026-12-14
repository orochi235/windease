# stories.tear-workspace: saturation

Repeated blind reviews of the area `stories.tear-workspace` (4 files, 1976 lines) at the frozen commit
`3a19b3123e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.4%). The next defect should cost about $0.31. `skulkr scour report stories.tear-workspace` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.27 |    $0.04 |     1.4 |
|   2 | codex  |        8 |   2 |        9 |   3 |   6 |        9.4 |    0.4 |     4.0% | $0.50 |    $0.09 |     2.1 |
|   3 | codex  |        8 |   2 |       11 |   5 |   0 |       17.7 |    6.7 |    17.4% | $0.49 |    $0.11 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       11 |       17.7 |    6.7 |    17.4% |       – |
| all sources | Chao2     |         3 |       11 |        3.0 |    6.7 |    17.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                               | where                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | Changing tear size leaves the original tear configuration active                                     | src/react/stories/TearOut.stories.tsx:222 (TearOut)       |     1 |     3 | medium   |
| D2  | Bounce retains every completed timeout handle                                                        | src/react/stories/Throttling.stories.tsx:209 (BounceDemo) |     1 |     3 | low      |
| D3  | Send to main moves the previously focused panel after focus changes within one root                  | src/react/stories/Workspace.stories.tsx:160 (FocusedRoot) |     1 |     3 | medium   |
| D4  | Truth vs. Published misses truth-only changes                                                        | src/react/stories/Throttling.stories.tsx:539 (TvpDemo)    |     1 |     3 | medium   |
| D5  | Bounce initially reports an already open gate during a fresh dwell                                   | src/react/stories/Throttling.stories.tsx:175 (BounceDemo) |     1 |     1 | low      |
| D6  | Keyboard users cannot switch away from the selected tear-out tab                                     | src/react/stories/TearOut.stories.tsx:147 (PanelStack)    |     1 |     3 | medium   |
| D7  | The tear-out caption promises the cursor position even when the panel must be clamped                | src/react/stories/TearOut.stories.tsx:238 (TearOut)       |     1 |     3 | low      |
| D8  | Bounce reports a reset as published even when the reset never lands                                  | src/react/stories/Throttling.stories.tsx:145 (BounceDemo) |     2 |     1 | medium   |
| D9  | The drawer motif paints its handle in the same fill as the drawer body, so the handle cannot be seen | src/react/stories/board-art.ts:97 (MOTIFS.drawer)         |     2 |     1 | low      |
| D10 | Bounce replay suppresses a transition even when dwell is set to zero                                 | src/react/stories/Throttling.stories.tsx:204 (BounceDemo) |     3 |     1 | low      |
| D11 | Cooper barrel bands are drawn past the edge of the barrel silhouette                                 | src/react/stories/board-art.ts:423 (MOTIFS.barrel)        |     3 |     1 | low      |
