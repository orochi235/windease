# stories.helpers: saturation

Repeated blind reviews of the area `stories.helpers` (7 files, 1246 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report stories.helpers` rewrites this file from the ledger.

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
|   8 | codex  |        4 |   4 |       28 |  10 |   4 |       38.9 |   10.9 |    13.6% | $0.47 |    $0.11 |     2.4 |
|   9 | codex  |        3 |   2 |       30 |  11 |   5 |       40.8 |   10.8 |    14.3% | $0.46 |    $0.11 |     2.1 |
|  10 | codex  |        5 |   4 |       34 |  14 |   6 |       48.7 |   14.7 |    17.3% | $0.51 |    $0.12 |     2.8 |
|  11 | codex  |        5 |   4 |       38 |  18 |   5 |       67.5 |   29.5 |    21.6% | $0.39 |    $0.11 |     1.8 |
|  12 | codex  |        3 |   0 |       38 |  16 |   6 |       57.6 |   19.6 |    18.3% | $0.47 |    $0.13 |     2.8 |
|  13 | codex  |        4 |   2 |       40 |  17 |   7 |       59.1 |   19.1 |    18.5% | $0.42 |    $0.13 |     2.1 |
|  14 | codex  |        5 |   2 |       42 |  18 |   7 |       63.5 |   21.5 |    18.7% | $0.41 |    $0.13 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       18 |       38.6 |   20.6 |    38.2% |       – |
| all sources | Chao2     |        14 |       42 |       14.0 |   21.5 |    18.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                     | where                                                                                                                                                           | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The declarative preset drops container policies that the same preset advertises                                            | src/react/stories/presetCode.tsx:20 (nodeProps)                                                                                                                 |     1 |     4 | medium   |
| D2  | Multiline preset strings produce invalid JavaScript                                                                        | src/react/stories/presetCode.tsx:117 (literal)                                                                                                                  |     1 |     4 | medium   |
| D3  | Quoted and entity-like IDs change or break in the JSX listing                                                              | src/react/stories/presetCode.tsx:72 (presetJsx)                                                                                                                 |     1 |     4 | low      |
| D4  | Custom leaf kinds disappear in the declarative preset                                                                      | src/react/stories/presetCode.tsx:30 (nodeProps)                                                                                                                 |     1 |     2 | medium   |
| D5  | The JSX tab emits plain strings where React expects branded node IDs                                                       | src/react/stories/presetCode.tsx:72 (presetJsx)                                                                                                                 |     1 |     4 | medium   |
| D6  | Elided array listings introduce a sparse element when copied                                                               | src/react/stories/presetCode.tsx:130 (literal)                                                                                                                  |     1 |     4 | medium   |
| D7  | Preset detail tabs have no arrow-key navigation                                                                            | src/react/stories/presetCode.tsx:164 (PresetCode)                                                                                                               |     1 |     4 | low      |
| D8  | Preset detail instances point their tabs at the same IDs                                                                   | src/react/stories/presetCode.tsx:170 (PresetCode)                                                                                                               |     1 |     3 | low      |
| D9  | Themed cards conceal the kind that determines where they can be dropped                                                    | src/react/stories/board-cards.ts:998 (cardPool)                                                                                                                 |     1 |     3 | medium   |
| D10 | Rounding each run independently silently cuts the last run in smaller pools                                                | src/react/stories/board-cards.ts:931 (themePlan)                                                                                                                |     1 |     2 | low      |
| D11 | Rendering a preset whose root is a leaf as an element throws                                                               | src/react/stories/presetCode.tsx:54 (presetElement)                                                                                                             |     2 |     2 | low      |
| D12 | The JSX listing drops layout options when it shortens a long child list                                                    | src/react/stories/presetCode.tsx:72 (presetJsx)                                                                                                                 |     2 |     1 | low      |
| D13 | Nonland cards with no theme get expansion marks that are meant only for themed cards                                       | src/react/stories/board-cards.ts:1001 (cardPool)                                                                                                                |     2 |     3 | low      |
| D14 | Two card name generators form incorrect English plurals                                                                    | src/react/stories/board-cards.ts:449 (nameOf), src/react/stories/board-cards.ts:505 (spellName)                                                                 |     3 |     1 | low      |
| D15 | Repel clips windows that its Add button successfully creates                                                               | src/react/stories/Repel.stories.tsx:88 (RepelZone)                                                                                                              |     5 |     3 | medium   |
| D16 | Scroll-aware navigation shows the same arrow behavior with the checkbox off                                                | src/react/stories/Scrolling.stories.tsx:197 (ScrollAwareNavigation)                                                                                             |     5 |     3 | medium   |
| D17 | Grid overflow story overstates the squeezed row height                                                                     | src/react/stories/Scrolling.stories.tsx:426 (GridOverflowModes)                                                                                                 |     5 |     3 | low      |
| D18 | Split controls lose the group that Unsplit should dissolve                                                                 | src/react/stories/SplitOperation.stories.tsx:107 (SplitAndUnsplit)                                                                                              |     5 |     3 | medium   |
| D19 | Unsplit leaves a refusal message for the old pane geometry                                                                 | src/react/stories/SplitOperation.stories.tsx:139 (SplitAndUnsplit)                                                                                              |     5 |     1 | low      |
| D20 | Stack labels still give the requested heights after the controls squeeze the panes                                         | src/react/stories/Stack.stories.tsx:40 (Stack)                                                                                                                  |     5 |     3 | low      |
| D21 | The touch playlist scrolls into empty space instead of revealing more rows                                                 | src/react/stories/Reorder.stories.tsx:203 (makePhoneStore)                                                                                                      |     6 |     1 | medium   |
| D22 | The seam beside Console can arm when dragged toward Preview, the wrong direction                                           | src/react/stories/SeamBury.stories.tsx:128 (DestroyOnOvershoot)                                                                                                 |     6 |     2 | low      |
| D23 | The seam stories tell users to release at a distance that has not yet armed the overshoot gesture                          | src/react/stories/SeamBury.stories.tsx:118 (DestroyOnOvershoot), src/react/stories/SeamBury.stories.tsx:251 (HideOnOvershoot)                                   |     6 |     1 | low      |
| D24 | Groups created by a horizontal split are never recorded, so the Unsplit button cannot dissolve them                        | src/react/stories/SplitOperation.stories.tsx:90 (splitX)                                                                                                        |     7 |     1 | medium   |
| D25 | The 60px drift control cannot demonstrate a limited move                                                                   | src/react/stories/Repel.stories.tsx:172 (Repel.argTypes)                                                                                                        |     8 |     3 | low      |
| D26 | Repel reports a negative gap while laying out with the default gap                                                         | src/react/stories/Repel.stories.tsx:160 (RepelZone)                                                                                                             |     8 |     5 | low      |
| D27 | Unsplit silently does nothing after a horizontal split at the root                                                         | src/react/stories/SplitOperation.stories.tsx:136 (unsplit)                                                                                                      |     8 |     1 | low      |
| D28 | The edge-scroll example gives a stale drop-registration rule                                                               | src/react/stories/Scrolling.stories.tsx:198 (RAMPS)                                                                                                             |     8 |     1 | low      |
| D29 | After a two-axis split, Unsplit loses track of the surviving column groups, so they cannot be dissolved                    | src/react/stories/SplitOperation.stories.tsx:69 (SplitAndUnsplit, attempt)                                                                                      |     9 |     2 | medium   |
| D30 | Stories that should only scroll vertically get a horizontal scrollbar when the platform's native scrollbars are wider      | src/react/stories/Scrolling.stories.tsx:181 (ScrollAwareNavigation), :240 (DragToTheEdgeToScroll), :300 (PresetDragToTheEdgeToScroll), :403 (GridOverflowModes) |     9 |     2 | low      |
| D31 | The folder selector shows which folder is selected only visually and does not expose the selection to assistive technology | src/react/stories/Reorder.stories.tsx:158 (Handle)                                                                                                              |    10 |     1 | low      |
| D32 | Native text-selection scrolling can still scroll the pane when the edge-scroll demo is set to Off                          | src/react/stories/Scrolling.stories.tsx:148 (paneChrome)                                                                                                        |    10 |     2 | medium   |
| D33 | Showing a hidden pane removes the control that has keyboard focus, so the keyboard user loses their place                  | src/react/stories/SeamBury.stories.tsx:211 (HiddenPanes)                                                                                                        |    10 |     1 | low      |
| D34 | The Unsplit button stays enabled when there is no group it can dissolve                                                    | src/react/stories/SplitOperation.stories.tsx:183 (SplitAndUnsplit)                                                                                              |    10 |     3 | low      |
| D35 | Trays starts with empty trays when embedded in the guide                                                                   | src/react/stories/RecursiveZones.stories.tsx:25 (Trays)                                                                                                         |    11 |     1 | medium   |
| D36 | The stackStrategy guide demo shows every pane at once instead of one at a time                                             | src/react/stories/Stack.stories.tsx:10 (STRATEGIES)                                                                                                             |    11 |     1 | medium   |
| D37 | The automatic-unsplit guide demo offers no way to trigger automatic unsplitting                                            | src/react/stories/SplitOperation.stories.tsx:136 (SplitAndUnsplit)                                                                                              |    11 |     1 | medium   |
| D38 | Some Trays control values make the item labels clip                                                                        | src/react/stories/RecursiveZones.stories.tsx:152 (Trays.argTypes)                                                                                               |    11 |     1 | low      |
| D39 | All three Recursive Zones controls leave the rendered tree unchanged                                                       | src/react/stories/RecursiveZones.stories.tsx:129 (Trays)                                                                                                        |    13 |     1 | medium   |
| D40 | Stack's Gap and Padding controls leave the rendered layout unchanged                                                       | src/react/stories/Stack.stories.tsx:60 (Stack)                                                                                                                  |    13 |     1 | medium   |
| D41 | Touch Hold says scrolling is disabled even when a swipe that starts between songs scrolls the list                         | src/react/stories/Reorder.stories.tsx:227 (TouchHold)                                                                                                           |    14 |     1 | low      |
| D42 | The destroy story's keyboard directions can lead the user to a seam that cannot arm the overshoot gesture                  | src/react/stories/SeamBury.stories.tsx:123 (DestroyOnOvershoot)                                                                                                 |    14 |     1 | low      |
