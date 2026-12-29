# stories.pack-split: saturation

Repeated blind reviews of the area `stories.pack-split` (7 files, 1246 lines) at the frozen commit
`e632a70ae2`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: the next defect would cost about $0.47, over the limit of $0.41 (4× the $0.10 going rate). The next defect should cost about $0.47. `skulkr ledger report stories.pack-split` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.22 |    $0.02 |     1.4 |
|   2 | codex  |       11 |   2 |       12 |   3 |   9 |       12.3 |    0.3 |     2.0% | $0.39 |    $0.05 |     1.9 |
|   3 | codex  |       10 |   1 |       12 |   2 |   2 |       12.7 |    0.7 |     3.3% | $0.40 |    $0.08 |     1.6 |
|   4 | codex  |        5 |   4 |       15 |   5 |   2 |       19.7 |    4.7 |    12.0% | $0.35 |    $0.09 |     1.7 |
|   5 | codex  |        6 |   1 |       16 |   3 |   5 |       16.7 |    0.7 |     4.4% | $0.34 |    $0.11 |     1.9 |
|   6 | codex  |        7 |   3 |       19 |   6 |   2 |       26.5 |    7.5 |    12.3% | $0.44 |    $0.11 |     2.4 |
|   7 | codex  |        9 |   7 |       24 |  11 |   2 |       49.9 |   25.9 |    21.6% | $0.33 |    $0.10 |     1.9 |
|   8 | codex  |        7 |   6 |       29 |  16 |   2 |       85.0 |   56.0 |    29.1% | $0.51 |    $0.10 |     2.5 |
|   9 | codex  |        9 |   3 |       32 |  15 |   6 |       48.7 |   16.7 |    22.7% | $0.46 |    $0.11 |     2.5 |
|  10 | codex  |        6 |   4 |       36 |  18 |   6 |       60.3 |   24.3 |    25.4% | $0.47 |    $0.11 |     2.5 |
|  11 | codex  |       11 |   1 |       37 |  17 |   5 |       63.3 |   26.3 |    22.3% | $0.49 |    $0.12 |     2.5 |
|  12 | codex  |        4 |   3 |       40 |  20 |   5 |       76.7 |   36.7 |    25.5% | $0.42 |    $0.12 |     2.3 |
|  13 | codex  |        5 |   2 |       42 |  21 |   6 |       75.9 |   33.9 |    25.7% | $0.39 |    $0.12 |     2.2 |
|  14 | codex  |        7 |   2 |       44 |  20 |   8 |       67.2 |   23.2 |    22.4% | $0.43 |    $0.13 |     2.4 |
|  15 | codex  |        6 |   2 |       46 |  22 |   7 |       78.3 |   32.3 |    23.9% | $0.44 |    $0.13 |     2.5 |
|  16 | codex  |        2 |   2 |       48 |  24 |   7 |       86.6 |   38.6 |    25.7% | $0.30 |    $0.13 |     1.2 |
|  17 | codex  |        3 |   1 |       49 |  23 |   9 |       76.7 |   27.7 |    23.6% | $0.46 |    $0.14 |     2.6 |
|  18 | codex  |        3 |   0 |       49 |  22 |   8 |       77.6 |   28.6 |    22.0% | $0.37 |    $0.15 |     1.9 |
|  19 | codex  |        4 |   0 |       49 |  22 |   7 |       81.8 |   32.8 |    21.5% | $0.39 |    $0.16 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        3 |        3.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        19 |       49 |       19.0 |   32.8 |    21.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                                                                | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The JSX listing passes plain strings to branded NodeId props                                                                  | src/react/stories/presetCode.tsx:71 (presetJsx)                                                      |     1 |     3 | medium   |
| D2  | The JSX builder drops preset pinning and group cleanup policies                                                               | src/react/stories/presetCode.tsx:20 (nodeProps)                                                      |     1 |     3 | medium   |
| D3  | Elided arrays in source listings contain an extra empty slot                                                                  | src/react/stories/presetCode.tsx:129 (literal)                                                       |     1 |     3 | medium   |
| D4  | Multiline preset strings produce invalid JavaScript literals                                                                  | src/react/stories/presetCode.tsx:116 (literal)                                                       |     1 |     3 | medium   |
| D5  | JSX attributes containing quote or entity text fail to round-trip                                                             | src/react/stories/presetCode.tsx:71 (presetJsx)                                                      |     1 |     3 | low      |
| D6  | Preset detail tabs do not support arrow-key navigation                                                                        | src/react/stories/presetCode.tsx:165 (PresetCode)                                                    |     1 |     3 | low      |
| D7  | Ordinary nonland cards leak into sets reserved for themes                                                                     | src/react/stories/board-cards.ts:897 (OPEN_EXPANSIONS)                                               |     1 |     3 | low      |
| D8  | Themed auras lack the type and rules cues needed to play them                                                                 | src/react/stories/board-cards.ts:998 (cardPool)                                                      |     1 |     2 | medium   |
| D9  | Custom leaf kinds are lost in the generated React tree                                                                        | src/react/stories/presetCode.tsx:30 (nodeProps)                                                      |     1 |     2 | medium   |
| D10 | Multiple preset detail sections cross-reference the first section's tabs and panel                                            | src/react/stories/presetCode.tsx:170 (PresetCode)                                                    |     1 |     3 | low      |
| D11 | Rounding small pools independently can erase later themed runs                                                                | src/react/stories/board-cards.ts:931 (themePlan)                                                     |     2 |     1 | low      |
| D12 | Pack details mix the active viewport and strategy with the authored defaults                                                  | src/react/stories/presetCode.tsx:189 (PresetCode)                                                    |     2 |     1 | low      |
| D13 | Rebuilding a Golden Layout preset that holds a single component as JSX throws                                                 | src/react/stories/presetCode.tsx:54 (presetElement)                                                  |     3 |    10 | medium   |
| D14 | The declarative preset drops container policies that the same preset advertises                                               | src/react/stories/presetCode.tsx:20 (nodeProps)                                                      |     – |     0 | medium   |
| D15 | Multiline preset strings produce invalid JavaScript                                                                           | src/react/stories/presetCode.tsx:117 (literal)                                                       |     – |     0 | medium   |
| D16 | Quoted and entity-like IDs change or break in the JSX listing                                                                 | src/react/stories/presetCode.tsx:72 (presetJsx)                                                      |     – |     0 | low      |
| D17 | Custom leaf kinds disappear in the declarative preset                                                                         | src/react/stories/presetCode.tsx:30 (nodeProps)                                                      |     – |     0 | medium   |
| D18 | The JSX tab emits plain strings where React expects branded node IDs                                                          | src/react/stories/presetCode.tsx:72 (presetJsx)                                                      |     – |     0 | medium   |
| D19 | Elided array listings introduce a sparse element when copied                                                                  | src/react/stories/presetCode.tsx:130 (literal)                                                       |     – |     0 | medium   |
| D20 | Preset detail tabs have no arrow-key navigation                                                                               | src/react/stories/presetCode.tsx:164 (PresetCode)                                                    |     – |     0 | low      |
| D21 | Preset detail instances point their tabs at the same IDs                                                                      | src/react/stories/presetCode.tsx:170 (PresetCode)                                                    |     – |     0 | low      |
| D22 | Themed cards conceal the kind that determines where they can be dropped                                                       | src/react/stories/board-cards.ts:998 (cardPool)                                                      |     – |     0 | medium   |
| D23 | Rounding each run independently silently cuts the last run in smaller pools                                                   | src/react/stories/board-cards.ts:931 (themePlan)                                                     |     – |     0 | low      |
| D24 | Rendering a preset whose root is a leaf as an element throws                                                                  | src/react/stories/presetCode.tsx:54 (presetElement)                                                  |     4 |     9 | medium   |
| D25 | The JSX listing drops layout options when it shortens a long child list                                                       | src/react/stories/presetCode.tsx:72 (presetJsx)                                                      |     – |     0 | low      |
| D26 | Nonland cards with no theme get expansion marks that are meant only for themed cards                                          | src/react/stories/board-cards.ts:1001 (cardPool)                                                     |     – |     0 | low      |
| D27 | Two card name generators form incorrect English plurals                                                                       | src/react/stories/board-cards.ts:449 (nameOf), src/react/stories/board-cards.ts:505 (spellName)      |     – |     0 | low      |
| D28 | The Excel Mechanics and Data preset listings cannot be loaded together                                                        | src/react/stories/presetCode.tsx:132 (literal)                                                       |     4 |     5 | medium   |
| D29 | A saved pin index can throw when the abbreviated JSX listing, with its shortened child list, is mounted                       | src/react/stories/presetCode.tsx:91 (presetJsx)                                                      |     4 |     3 | low      |
| D30 | Preset listings lose an own property named __proto__                                                                          | src/react/stories/presetCode.tsx:144 (literal)                                                       |     4 |     3 | low      |
| D31 | The scrollable code panel has no explicit keyboard tab stop                                                                   | src/react/stories/presetCode.tsx:215 (PresetCode)                                                    |     4 |     3 | medium   |
| D32 | The generated strip example omits the preset's resize handles, so the declarative strip cannot be resized                     | src/react/stories/presetCode.tsx:23 (nodeProps)                                                      |     5 |     1 | medium   |
| D33 | Switching between long preset tabs keeps the previous tab's scroll position in the code panel                                 | src/react/stories/presetCode.tsx:213 (PresetCode)                                                    |     6 |     1 | low      |
| D34 | The Mechanics tab shortens arrays that define layout, so the listing loses layout-defining data                               | src/react/stories/presetCode.tsx:237 (PresetCode)                                                    |     6 |     1 | medium   |
| D35 | A pane explicitly marked visible can stay hidden after a preset update because the visible prop is not re-asserted            | src/react/stories/presetCode.tsx:41 (nodeProps)                                                      |     6 |     1 | low      |
| D36 | Generated JSX does not carry over Dockview's initial focus, so the declarative preset starts with a different focused pane    | src/react/stories/presetCode.tsx:57 (presetElement), src/react/stories/presetCode.tsx:77 (presetJsx) |     7 |     1 | medium   |
| D37 | An arrange-locked container's saved strategy state is lost in the generated JSX                                               | src/react/stories/presetCode.tsx:35 (nodeProps)                                                      |     7 |     4 | medium   |
| D38 | Abbreviated JSX rewrites explicit pin indices even when the pinned slot survives the shortening                               | src/react/stories/presetCode.tsx:45 (nodeProps), src/react/stories/presetCode.tsx:111 (presetJsx)    |     7 |     1 | low      |
| D39 | Abbreviated JSX can drop a stack's selected tab while keeping its ID as the active ID                                         | src/react/stories/presetCode.tsx:103 (presetJsx)                                                     |     7 |     1 | low      |
| D40 | The Data listing shortens track arrays inside the sample nodes it keeps, so the listed layout data is incomplete              | src/react/stories/presetCode.tsx:281 (PresetDataListing)                                             |     7 |     1 | low      |
| D41 | Generated JSX skips initial pins for children of an arrange-locked parent                                                     | src/react/stories/presetCode.tsx:45 (nodeProps), src/react/stories/presetCode.tsx:49 (nodeProps)     |     7 |     2 | medium   |
| D42 | Applying an explicit pin in generated JSX can clear a grid cell                                                               | src/react/stories/presetCode.tsx:42 (nodeProps), src/react/stories/presetCode.tsx:45 (nodeProps)     |     7 |     1 | low      |
| D43 | The custom wrapAround navigation policy still follows the original order after a keyboard reorder                             | src/react/stories/NavigationPolicy.stories.tsx:64 (wrapAround)                                       |     – |     0 | medium   |
| D44 | The navigation comparison story starts with keyboard focus on the second board instead of the first                           | src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)                                        |     – |     0 | low      |
| D45 | The navigation comparison story takes keyboard focus as soon as it mounts                                                     | src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)                                        |     – |     0 | low      |
| D46 | The navigation policy instructions leave out that the policy needs usable geometry to work                                    | src/react/stories/NavigationPolicy.stories.tsx:145 (WrappingAtTheEnds)                               |     – |     0 | low      |
| D47 | At ordinary viewport widths the navigation comparison story pushes the custom board offscreen                                 | src/react/stories/NavigationPolicy.stories.tsx:101 (Board)                                           |     8 |     3 | low      |
| D48 | The abbreviated Chrome JSX drops the tab that the close-fallback demonstration needs                                          | src/react/stories/presetCode.tsx:131 (presetJsx)                                                     |     8 |     3 | medium   |
| D49 | With declarative preset pins, an implicit pin can take a slot reserved by a numeric pin                                       | src/react/stories/presetCode.tsx:46 (nodeProps)                                                      |     8 |     3 | medium   |
| D50 | Declarative initialization hides the active pane before its configured fallback is visible                                    | src/react/stories/presetCode.tsx:66 (presetElement)                                                  |     8 |     3 | medium   |
| D51 | An invalid initial focus is applied after the declarative tree has mounted                                                    | src/react/stories/presetCode.tsx:82 (PresetInitialFocus)                                             |     8 |     2 | low      |
| D52 | The JSX tab ignores the viewport supplied for the story                                                                       | src/react/stories/presetCode.tsx:316 (PresetCode)                                                    |     8 |     1 | low      |
| D53 | Arrow keys that the navigation policy refuses are not default-prevented, so they still scroll the page                        | src/react/stories/NavigationPolicy.stories.tsx:137 (WrappingAtTheEnds)                               |     9 |     2 | low      |
| D54 | Generated JSX leaves out the interactive controls of grid and desktop presets, so the declarative versions cannot be operated | src/react/stories/presetCode.tsx:31 (nodeProps)                                                      |     9 |     3 | medium   |
| D55 | Generated JSX clips scrolling grids because it never mounts a scrollport, so overflowing content cannot be reached            | src/react/stories/presetCode.tsx:37 (nodeProps)                                                      |     9 |     1 | medium   |
| D56 | Adding or removing initial focus remounts every pane in the preset                                                            | src/react/stories/presetCode.tsx:76 (presetElement)                                                  |    10 |     1 | medium   |
| D57 | Abbreviated JSX can switch a stack to a different visible tab                                                                 | src/react/stories/presetCode.tsx:131 (presetJsx)                                                     |    10 |     1 | medium   |
| D58 | Abbreviated JSX can leave a zoomed strip with no zoom target                                                                  | src/react/stories/presetCode.tsx:132 (presetJsx)                                                     |    10 |     2 | medium   |
| D59 | The generated Chrome stack gives users no way to switch tabs                                                                  | src/react/stories/presetCode.tsx:68 (presetElement), src/react/stories/presetCode.tsx:97 (presetJsx) |    10 |     1 | medium   |
| D60 | After a seam drag, a share that is positive can be shown as zero                                                              | src/react/stories/share-label.ts:7 (shareLabel)                                                      |    11 |     1 | low      |
| D61 | Generated JSX drops affordances from wrapped strategies                                                                       | src/react/stories/presetCode.tsx:58 (presetAffordances)                                              |    12 |     4 | medium   |
| D62 | A desktop preset that only enables minimize loses its minimize control in the generated JSX                                   | src/react/stories/presetCode.tsx:61 (presetAffordances)                                              |    12 |     3 | medium   |
| D63 | Replacing the preset tree can lose initial focus when the target ID is reused                                                 | src/react/stories/presetCode.tsx:108 (PresetInitialFocus)                                            |    12 |     2 | medium   |
| D64 | Generated Launchpad JSX drops the page switcher, so its pages cannot be changed                                               | src/react/stories/presetCode.tsx:58 (presetAffordances)                                              |    13 |     2 | medium   |
| D65 | Generated GIMP JSX reapplies starting positions after a window moves                                                          | src/react/stories/presetCode.tsx:47 (nodeProps)                                                      |    13 |     1 | medium   |
| D66 | The generated Windows 3.1 JSX omits the controls that restore minimized windows                                               | src/react/stories/presetCode.tsx:58 (presetAffordances)                                              |    14 |     1 | medium   |
| D67 | Duplicate numeric pin declarations are turned into valid JSX that places the nodes in different slots                         | src/react/stories/presetCode.tsx:73 (pinnedSlots)                                                    |    14 |     1 | medium   |
| D68 | Properties and JSX report different viewport sizes for the same story                                                         | src/react/stories/presetCode.tsx:350 (PresetCode)                                                    |    15 |     1 | low      |
| D69 | The Pinterest listings elide the full-width card the preset demonstrates                                                      | src/react/stories/presetCode.tsx:157 (presetJsx), src/react/stories/presetCode.tsx:235 (literal)     |    15 |     1 | medium   |
| D70 | Keyboard tear-out places the torn-out pane overlapping a palette even though there is room along the studio edge              | src/react/stories/tear-spot.ts:43 (openSpotFor)                                                      |    16 |     4 | medium   |
| D71 | Preset detail tabs intercept modified browser navigation keys instead of leaving them to the browser                          | src/react/stories/presetCode.tsx:314 (PresetCode)                                                    |    16 |     4 | medium   |
| D72 | Horizontal tab arrow keys move in the wrong direction in RTL                                                                  | src/react/stories/tab-keys.ts:14 (moveTab), src/react/stories/presetCode.tsx:317 (PresetCode)        |    17 |     3 | medium   |
