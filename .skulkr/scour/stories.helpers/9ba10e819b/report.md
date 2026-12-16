# stories.helpers: saturation

Repeated blind reviews of the area `stories.helpers` (7 files, 1246 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.35. `skulkr scour report stories.helpers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.24 |    $0.02 |     1.3 |
|   2 | codex  |       14 |   3 |       13 |   3 |  10 |       13.2 |    0.2 |     1.7% | $0.40 |    $0.05 |     2.0 |
|   3 | codex  |        9 |   1 |       14 |   3 |   4 |       14.8 |    0.8 |     4.0% | $0.36 |    $0.07 |     1.6 |
|   4 | codex  |        9 |   0 |       14 |   2 |   3 |       14.5 |    0.5 |     2.4% | $0.30 |    $0.09 |     1.6 |
|   5 | codex  |        6 |   6 |       20 |   8 |   3 |       28.5 |    8.5 |    14.3% | $0.35 |    $0.08 |     1.9 |
|   6 | codex  |        9 |   3 |       23 |   6 |   8 |       24.9 |    1.9 |     7.1% | $0.50 |    $0.09 |     2.9 |
|   7 | codex  |        7 |   1 |       24 |   6 |   4 |       27.9 |    3.9 |     7.9% | $0.33 |    $0.10 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       24 |       27.9 |    3.9 |     7.9% |       – |
| all sources | Chao2     |         7 |       24 |        7.0 |    3.9 |     7.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                                                                                         | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The declarative preset drops container policies that the same preset advertises                     | src/react/stories/presetCode.tsx:20 (nodeProps)                                                                               |     1 |     4 | medium   |
| D2  | Multiline preset strings produce invalid JavaScript                                                 | src/react/stories/presetCode.tsx:117 (literal)                                                                                |     1 |     4 | medium   |
| D3  | Quoted and entity-like IDs change or break in the JSX listing                                       | src/react/stories/presetCode.tsx:72 (presetJsx)                                                                               |     1 |     4 | low      |
| D4  | Custom leaf kinds disappear in the declarative preset                                               | src/react/stories/presetCode.tsx:30 (nodeProps)                                                                               |     1 |     2 | medium   |
| D5  | The JSX tab emits plain strings where React expects branded node IDs                                | src/react/stories/presetCode.tsx:72 (presetJsx)                                                                               |     1 |     4 | medium   |
| D6  | Elided array listings introduce a sparse element when copied                                        | src/react/stories/presetCode.tsx:130 (literal)                                                                                |     1 |     4 | medium   |
| D7  | Preset detail tabs have no arrow-key navigation                                                     | src/react/stories/presetCode.tsx:164 (PresetCode)                                                                             |     1 |     4 | low      |
| D8  | Preset detail instances point their tabs at the same IDs                                            | src/react/stories/presetCode.tsx:170 (PresetCode)                                                                             |     1 |     3 | low      |
| D9  | Themed cards conceal the kind that determines where they can be dropped                             | src/react/stories/board-cards.ts:998 (cardPool)                                                                               |     1 |     3 | medium   |
| D10 | Rounding each run independently silently cuts the last run in smaller pools                         | src/react/stories/board-cards.ts:931 (themePlan)                                                                              |     1 |     2 | low      |
| D11 | Rendering a preset whose root is a leaf as an element throws                                        | src/react/stories/presetCode.tsx:54 (presetElement)                                                                           |     2 |     2 | low      |
| D12 | The JSX listing drops layout options when it shortens a long child list                             | src/react/stories/presetCode.tsx:72 (presetJsx)                                                                               |     2 |     1 | low      |
| D13 | Nonland cards with no theme get expansion marks that are meant only for themed cards                | src/react/stories/board-cards.ts:1001 (cardPool)                                                                              |     2 |     3 | low      |
| D14 | Two card name generators form incorrect English plurals                                             | src/react/stories/board-cards.ts:449 (nameOf), src/react/stories/board-cards.ts:505 (spellName)                               |     3 |     1 | low      |
| D15 | Repel clips windows that its Add button successfully creates                                        | src/react/stories/Repel.stories.tsx:88 (RepelZone)                                                                            |     5 |     3 | medium   |
| D16 | Scroll-aware navigation shows the same arrow behavior with the checkbox off                         | src/react/stories/Scrolling.stories.tsx:197 (ScrollAwareNavigation)                                                           |     5 |     3 | medium   |
| D17 | Grid overflow story overstates the squeezed row height                                              | src/react/stories/Scrolling.stories.tsx:426 (GridOverflowModes)                                                               |     5 |     3 | low      |
| D18 | Split controls lose the group that Unsplit should dissolve                                          | src/react/stories/SplitOperation.stories.tsx:107 (SplitAndUnsplit)                                                            |     5 |     3 | medium   |
| D19 | Unsplit leaves a refusal message for the old pane geometry                                          | src/react/stories/SplitOperation.stories.tsx:139 (SplitAndUnsplit)                                                            |     5 |     1 | low      |
| D20 | Stack labels still give the requested heights after the controls squeeze the panes                  | src/react/stories/Stack.stories.tsx:40 (Stack)                                                                                |     5 |     3 | low      |
| D21 | The touch playlist scrolls into empty space instead of revealing more rows                          | src/react/stories/Reorder.stories.tsx:203 (makePhoneStore)                                                                    |     6 |     1 | medium   |
| D22 | The seam beside Console can arm when dragged toward Preview, the wrong direction                    | src/react/stories/SeamBury.stories.tsx:128 (DestroyOnOvershoot)                                                               |     6 |     2 | low      |
| D23 | The seam stories tell users to release at a distance that has not yet armed the overshoot gesture   | src/react/stories/SeamBury.stories.tsx:118 (DestroyOnOvershoot), src/react/stories/SeamBury.stories.tsx:251 (HideOnOvershoot) |     6 |     1 | low      |
| D24 | Groups created by a horizontal split are never recorded, so the Unsplit button cannot dissolve them | src/react/stories/SplitOperation.stories.tsx:90 (splitX)                                                                      |     7 |     1 | medium   |
