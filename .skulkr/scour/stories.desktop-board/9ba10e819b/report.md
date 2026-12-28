# stories.desktop-board: saturation

Repeated blind reviews of the area `stories.desktop-board` (4 files, 1521 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: D73 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr ledger report stories.desktop-board` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.21 |    $0.02 |     1.5 |
|   2 | codex  |       12 |   3 |       13 |   4 |   9 |       13.4 |    0.4 |     3.3% | $0.46 |    $0.05 |     1.7 |
|   3 | codex  |       15 |   4 |       17 |   6 |   2 |       23.0 |    6.0 |    12.2% | $0.59 |    $0.07 |     3.2 |
|   4 | codex  |        3 |   3 |       20 |   9 |   2 |       35.2 |   15.2 |    19.6% | $0.43 |    $0.08 |     2.2 |
|   5 | codex  |        4 |   1 |       21 |   7 |   5 |       24.9 |    3.9 |    11.7% | $0.32 |    $0.10 |     1.5 |
|   6 | codex  |        5 |   1 |       22 |   8 |   3 |       30.9 |    8.9 |    14.8% | $0.37 |    $0.11 |     2.1 |
|   7 | codex  |        4 |   4 |       26 |  12 |   3 |       46.6 |   20.6 |    21.7% | $0.45 |    $0.11 |     2.6 |
|   8 | codex  |        4 |   3 |       29 |  14 |   4 |       50.4 |   21.4 |    23.5% | $0.45 |    $0.11 |     2.2 |
|   9 | codex  |        5 |   3 |       32 |  17 |   3 |       74.8 |   42.8 |    27.6% | $0.47 |    $0.12 |     2.6 |
|  10 | codex  |        4 |   1 |       33 |  16 |   5 |       56.0 |   23.0 |    23.7% | $0.41 |    $0.13 |     2.2 |
|  11 | codex  |        6 |   3 |       36 |  18 |   5 |       65.5 |   29.5 |    24.7% | $0.52 |    $0.13 |     2.5 |
|  12 | codex  |        5 |   3 |       39 |  21 |   5 |       79.4 |   40.4 |    28.0% | $0.44 |    $0.13 |     2.4 |
|  13 | codex  |        4 |   2 |       41 |  22 |   6 |       78.2 |   37.2 |    28.1% | $0.45 |    $0.14 |     2.4 |
|  14 | codex  |        6 |   4 |       45 |  25 |   6 |       93.4 |   48.4 |    29.8% | $0.48 |    $0.13 |     4.7 |
|  15 | codex  |        7 |   3 |       48 |  26 |   7 |       93.1 |   45.1 |    28.5% | $0.54 |    $0.14 |     4.5 |
|  16 | codex  |        6 |   3 |       51 |  29 |   6 |      116.7 |   65.7 |    30.3% | $0.41 |    $0.14 |     2.9 |
|  17 | codex  |        4 |   4 |       55 |  33 |   6 |      140.4 |   85.4 |    33.3% | $0.54 |    $0.14 |     2.7 |
|  18 | codex  |        5 |   4 |       59 |  36 |   7 |      146.4 |   87.4 |    34.5% | $0.58 |    $0.14 |     3.5 |
|  19 | codex  |        6 |   2 |       61 |  35 |   9 |      125.5 |   64.5 |    31.5% | $0.62 |    $0.14 |     3.6 |
|  20 | codex  |        5 |   2 |       63 |  37 |   7 |      155.9 |   92.9 |    32.1% | $0.59 |    $0.15 |     3.3 |
|  21 | codex  |        5 |   2 |       65 |  37 |   9 |      137.4 |   72.4 |    30.6% | $0.57 |    $0.15 |     4.4 |
|  22 | codex  |        4 |   3 |       68 |  40 |   8 |      163.5 |   95.5 |    32.2% | $0.65 |    $0.15 |     3.5 |
|  23 | codex  |        3 |   2 |       70 |  42 |   8 |      175.5 |  105.5 |    33.0% | $0.54 |    $0.16 |     3.1 |
|  24 | codex  |        3 |   0 |       70 |  40 |  10 |      146.7 |   76.7 |    30.6% | $0.64 |    $0.17 |     3.0 |
|  25 | codex  |        3 |   3 |       73 |  43 |  10 |      161.8 |   88.8 |    32.2% | $0.54 |    $0.17 |     2.8 |
|  26 | codex  |        3 |   3 |       76 |  46 |  10 |      177.7 |  101.7 |    33.7% | $0.68 |    $0.17 |     3.7 |
|  27 | codex  |        2 |   1 |       77 |  46 |  11 |      169.6 |   92.6 |    33.2% | $0.59 |    $0.18 |     3.6 |
|  28 | codex  |        2 |   1 |       78 |  46 |  12 |      163.0 |   85.0 |    32.7% | $0.51 |    $0.18 |     2.9 |
|  29 | codex  |        3 |   3 |       81 |  49 |  12 |      177.6 |   96.6 |    34.2% | $0.67 |    $0.18 |     3.2 |
|  30 | codex  |        2 |   0 |       81 |  48 |  12 |      173.8 |   92.8 |    33.0% | $0.57 |    $0.19 |     2.7 |
|  31 | codex  |        4 |   2 |       83 |  50 |  11 |      193.0 |  110.0 |    33.5% | $0.62 |    $0.19 |     3.2 |
|  32 | codex  |        2 |   1 |       84 |  51 |  11 |      198.5 |  114.5 |    33.8% | $0.45 |    $0.19 |     2.0 |
|  33 | codex  |        2 |   2 |       86 |  53 |  11 |      209.8 |  123.8 |    34.6% | $0.46 |    $0.20 |     2.3 |
|  34 | codex  |        4 |   2 |       88 |  54 |  12 |      205.9 |  117.9 |    34.4% | $0.59 |    $0.20 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       19 |       69.6 |   50.6 |    54.0% |       – |
| all sources | Chao2     |        34 |       88 |       34.0 |  117.9 |    34.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                          | where                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Closing a minimized window in confirm mode hides the confirmation buttons                                       | src/react/stories/DesktopControls.stories.tsx:115 (chrome)                   |     1 |     3 | medium   |
| D2  | Changing the close action can leave an old confirmation on a reopened window                                    | src/react/stories/DesktopControls.stories.tsx:143 (ControlsDesktop)          |     1 |     3 | low      |
| D3  | Two split preview stories share one native radio group                                                          | src/react/stories/DropOnEdge.stories.tsx:139 (SplitOnDrop)                   |     1 |     1 | low      |
| D4  | The opening deal removes undealt cards from the library                                                         | src/react/stories/ExoticBoard.stories.tsx:186 (deal)                         |     1 |     3 | medium   |
| D5  | Costed cards can be played with an empty mana pool                                                              | src/react/stories/ExoticBoard.stories.tsx:1078 (DuelBoard)                   |     1 |     3 | medium   |
| D6  | An aura can be played directly into a table row                                                                 | src/react/stories/ExoticBoard.stories.tsx:787 (Band)                         |     1 |     3 | medium   |
| D7  | Dragging a resting aura tab moves its host unit                                                                 | src/react/stories/ExoticBoard.stories.tsx:650 (AuraSlot)                     |     1 |     3 | medium   |
| D8  | A quick double-click on a land credits mana twice for one turn                                                  | src/react/stories/ExoticBoard.stories.tsx:718 (CardFace)                     |     1 |     3 | medium   |
| D9  | Moving tapped lands out of the land row lets their mana be counted repeatedly                                   | src/react/stories/ExoticBoard.stories.tsx:720 (CardFace)                     |     1 |     3 | medium   |
| D10 | The lightbox allows keyboard actions on the board behind it                                                     | src/react/stories/ExoticBoard.stories.tsx:1017 (Lightbox)                    |     1 |     3 | medium   |
| D11 | Turning off window controls can leave an already-shaded window stranded with no way to unshade it               | src/react/stories/DesktopControls.stories.tsx:78 (useControlsStore)          |     2 |     1 | low      |
| D12 | Inside a newly created column, the edge-drop instructions describe the directions backwards                     | src/react/stories/DropOnEdge.stories.tsx:103 (SplitOnDrop)                   |     2 |     2 | low      |
| D13 | Opponent units are highlighted as aura targets but then refuse the drop                                         | src/react/stories/ExoticBoard.stories.tsx:634 (AuraSlot)                     |     2 |     2 | low      |
| D14 | The whole pane body acts as a drag handle, so pointer-down anywhere in a pane starts a drag                     | src/react/stories/DropOnEdge.stories.tsx:96 (SplitOnDrop)                    |     3 |     1 | low      |
| D15 | Touch swipes across hand cards start a card drag instead of scrolling the hand                                  | src/react/stories/ExoticBoard.stories.tsx:343 (makeStore)                    |     3 |     1 | medium   |
| D16 | Units enlarged in the lightbox lose the clearance reserved for their power badge                                | src/react/stories/ExoticBoard.stories.tsx:1035 (Lightbox)                    |     3 |     1 | low      |
| D17 | A scrolled hand accepts cards dropped onto the pile rail                                                        | src/react/stories/ExoticBoard.stories.tsx:845 (YourHand)                     |     3 |     1 | medium   |
| D18 | The split instructions send corner drops to the wrong gesture                                                   | src/react/stories/DropOnEdge.stories.tsx:163 (SplitOnDrop)                   |     4 |     2 | low      |
| D19 | Untapping a land can remove mana credited by a different land                                                   | src/react/stories/ExoticBoard.stories.tsx:973 (useGameState.spend)           |     4 |     3 | medium   |
| D20 | Activating an attached aura's button does nothing                                                               | src/react/stories/ExoticBoard.stories.tsx:706 (AuraTab)                      |     4 |     3 | low      |
| D21 | The opponent's hand is fitted from the full-size field viewport                                                 | src/react/stories/ExoticBoard.stories.tsx:803 (Band)                         |     5 |     1 | low      |
| D22 | A crowded table band keeps accepting dropped cards even though its fitted frame can hide them                   | src/react/stories/ExoticBoard.stories.tsx:804 (Band)                         |     6 |     1 | medium   |
| D23 | Layout mode and element mode render the same split preview because CSS flow positions it the same way in both   | src/react/stories/DropOnEdge.stories.tsx:183 (SplitOnDrop)                   |     7 |     5 | low      |
| D24 | When units overlap, an aura dropped on the visible target attaches to the unit behind it                        | src/react/stories/ExoticBoard.stories.tsx:660 (AuraSlot)                     |     7 |     6 | medium   |
| D25 | Card faces have no standard keyboard action that opens the lightbox                                             | src/react/stories/ExoticBoard.stories.tsx:766 (CardFace)                     |     7 |     1 | low      |
| D26 | A second close request silently replaces the confirmation still pending from the first                          | src/react/stories/DesktopControls.stories.tsx:137 (ControlsDesktop)          |     7 |     2 | low      |
| D27 | Existing aura tabs stretch to their host's full height while another aura is being dragged                      | src/react/stories/ExoticBoard.stories.tsx:659 (AuraSlot)                     |     8 |     3 | medium   |
| D28 | The card lightbox cuts off the card in narrow portrait viewports                                                | src/react/stories/ExoticBoard.stories.tsx:1121 (Lightbox)                    |     8 |     1 | low      |
| D29 | Opponent cards block reordering by pointer but allow the same move from the keyboard                            | src/react/stories/ExoticBoard.stories.tsx:811 (Band)                         |     8 |     1 | low      |
| D30 | The deal documentation states the wrong rule for which drops a row accepts                                      | src/react/stories/ExoticBoard.stories.tsx:156 (DEAL)                         |     9 |     1 | low      |
| D31 | The card's tap toggle does not tell assistive technology whether the card is tapped                             | src/react/stories/ExoticBoard.stories.tsx:763 (CardFace)                     |     9 |     1 | low      |
| D32 | Closing and then reopening a window from the keyboard loses keyboard focus                                      | src/react/stories/DesktopControls.stories.tsx:139 (ControlsDesktop)          |     9 |     1 | medium   |
| D33 | A regular pointer tap on a hand card cannot open its detail view (lightbox)                                     | src/react/stories/ExoticBoard.stories.tsx:766 (CardFace)                     |    10 |     1 | low      |
| D34 | Tabbing to a clipped resize handle scrolls the fixed desktop                                                    | src/react/stories/DesktopControls.stories.tsx:171 (ControlsDesktop)          |    11 |     1 | medium   |
| D35 | Keyboard focus is not moved into the close confirmation and stays outside it                                    | src/react/stories/DesktopControls.stories.tsx:136 (ControlsDesktop)          |    11 |     1 | low      |
| D36 | A second click during a turn can restart that same turn                                                         | src/react/stories/ExoticBoard.stories.tsx:953 (useGameState)                 |    11 |     1 | low      |
| D37 | Desktop window lights are drawn outside the areas that respond to clicks                                        | src/react/stories/DesktopControls.stories.tsx:130 (chrome)                   |    12 |     5 | medium   |
| D38 | After a split, CSS flow leaves a blank third of the workbench                                                   | src/react/stories/DropOnEdge.stories.tsx:142 (SplitOnDrop)                   |    12 |     2 | medium   |
| D39 | A land shows it will give mana in a row where tapping it gives none                                             | src/react/stories/ExoticBoard.stories.tsx:825 (Band)                         |    12 |     1 | medium   |
| D40 | Opponent cards can still start a pointer drag, but there is nowhere the drag can land                           | src/react/stories/ExoticBoard.stories.tsx:380 (makeStore)                    |    13 |     3 | low      |
| D41 | A magnified hand card comes apart from its layout box and from its attached aura tabs                           | src/react/stories/ExoticBoard.stories.tsx:93 (STRATEGIES.hand)               |    13 |     1 | medium   |
| D42 | Reopening a window from the keyboard drops focus when the Close control is disabled                             | src/react/stories/DesktopControls.stories.tsx:228 (ControlsDesktop)          |    14 |     3 | low      |
| D43 | A zoomed window leaves the controls it covers in the keyboard tab order, and focusing them does not reveal them | src/react/stories/DesktopControls.stories.tsx:23 (STRATEGIES.layout)         |    14 |     1 | medium   |
| D44 | Attached auras lose their overlap layout as soon as a drag ends                                                 | src/react/stories/ExoticBoard.stories.tsx:673 (AuraSlot)                     |    14 |     1 | low      |
| D45 | A tapped land moved out of its row loses its unspent mana and adds nothing when it comes back                   | src/react/stories/ExoticBoard.stories.tsx:984 (useGameState)                 |    14 |     1 | low      |
| D46 | A pending keyboard focus handoff can fire later and steal focus when Close is re-enabled                        | src/react/stories/DesktopControls.stories.tsx:196 (ControlsDesktop)          |    15 |     1 | low      |
| D47 | Attached auras can grow past the bottom edge of their host unit                                                 | src/react/stories/ExoticBoard.stories.tsx:676 (AuraSlot)                     |    15 |     1 | low      |
| D48 | Aura drop previews reserve space for a full card instead of an aura tab                                         | src/react/stories/ExoticBoard.stories.tsx:660 (AuraSlot)                     |    15 |     1 | low      |
| D49 | The visible workbench hints leave out the edges that reorder a pane                                             | src/react/stories/DropOnEdge.stories.tsx:103 (SplitOnDrop)                   |    16 |     1 | low      |
| D50 | Reopening a hidden window can leave it completely covered by other windows                                      | src/react/stories/DesktopControls.stories.tsx:228 (reopen)                   |    16 |     1 | medium   |
| D51 | Dismissing the card lightbox can lose focus instead of returning it to its opener                               | src/react/stories/ExoticBoard.stories.tsx:1101 (Lightbox)                    |    16 |     1 | low      |
| D52 | Zooming a window leaves the move and resize handles it fully covers in the keyboard tab order                   | src/react/stories/DesktopControls.stories.tsx:33 (STRATEGIES.desktop.layout) |    17 |     5 | medium   |
| D53 | A drop on Front's painted title bar can land in the Back window behind it                                       | src/react/stories/DesktopOverlap.stories.tsx:84 (CHROME strip-window)        |    17 |     2 | medium   |
| D54 | A tapped aura takes up a different footprint in the drop preview than it does once attached to the host         | src/react/stories/ExoticBoard.stories.tsx:83 (auraPreviewItem)               |    17 |     2 | low      |
| D55 | A crowded band changes scale when the card shown in its drop preview is actually dropped                        | src/react/stories/ExoticBoard.stories.tsx:825 (Band)                         |    17 |     1 | low      |
| D56 | The overlap desktop sets up title-bar dragging but never mounts the drag handles                                | src/react/stories/DesktopOverlap.stories.tsx:102 (DropOnTop)                 |    18 |     3 | low      |
| D57 | A stoplight covered jointly by two higher windows stays keyboard-operable                                       | src/react/stories/DesktopControls.stories.tsx:34 (STRATEGIES.desktop.layout) |    18 |     2 | low      |
| D58 | An attached aura dragged back into the hand previews as a chip instead of a hand card                           | src/react/stories/ExoticBoard.stories.tsx:908 (YourHand)                     |    18 |     3 | medium   |
| D59 | An attached aura changes orientation when another aura starts dragging                                          | src/react/stories/ExoticBoard.stories.tsx:691 (AuraSlot)                     |    18 |     1 | low      |
| D60 | A drop on a pane's painted bottom edge can resolve to an insertion instead of an edge split                     | src/react/stories/DropOnEdge.stories.tsx:106 (SplitOnDrop panel chrome)      |    19 |     1 | low      |
| D61 | The inspect button covers the card's printed mana and cost                                                      | src/react/stories/ExoticBoard.stories.tsx:807 (CardFace)                     |    19 |     1 | medium   |
| D62 | On a turned (rotated) unit, aura drop insertion is computed along the wrong screen axis                         | src/react/stories/ExoticBoard.stories.tsx:693 (AuraSlot)                     |    20 |     1 | medium   |
| D63 | A touch swipe that starts on an attached aura tab starts a drag instead of scrolling the page                   | src/react/stories/ExoticBoard.stories.tsx:761 (AuraTab)                      |    20 |     1 | low      |
| D64 | A touch long press on a card can open the inspection view while the board is starting a drag                    | src/react/stories/ExoticBoard.stories.tsx:799 (CardFace)                     |    21 |     1 | medium   |
| D65 | The board's instructions tell players to drop the opening aura onto targets that refuse it                      | src/react/stories/ExoticBoard.stories.tsx:1274 (DuelBoard)                   |    21 |     1 | low      |
| D66 | Reopening an unregistered window can leave it completely covered by other windows                               | src/react/stories/DesktopControls.stories.tsx:265 (reopen)                   |    22 |     2 | medium   |
| D67 | A completely obscured stoplight can still receive keyboard activation                                           | src/react/stories/DesktopControls.stories.tsx:62 (STRATEGIES.desktop.layout) |    22 |     1 | low      |
| D68 | Starting an aura drag resets the scroll position of other units' aura tabs                                      | src/react/stories/ExoticBoard.stories.tsx:742 (AuraSlot)                     |    22 |     2 | low      |
| D69 | The minimize control uses the legacy gray button instead of the yellow stoplight                                | src/react/stories/DesktopControls.stories.tsx:16 (story stylesheet imports)  |    23 |     1 | low      |
| D70 | Moving the pointer onto the exposed top of a magnified hand card collapses the magnification                    | src/react/stories/ExoticBoard.stories.tsx:991 (YourHand)                     |    23 |     1 | medium   |
| D71 | Closing a window can strand keyboard focus on the page                                                          | src/react/stories/DesktopControls.stories.tsx:233 (ControlsDesktop)          |    25 |     1 | low      |
| D72 | The empty top of the hand dock covers the bottom of the land row                                                | src/react/stories/ExoticBoard.stories.tsx:986 (YourHand)                     |    25 |     2 | medium   |
| D73 | Dragging an aura discards the host's visible tab scroll for the duration of the drag                            | src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)                     |    25 |     5 | medium   |
| D74 | Dragging a window past the top or left shifts the entire overlap desktop                                        | src/react/stories/DesktopOverlap.stories.tsx:44 (useOverlapStore)            |    26 |     3 | medium   |
| D75 | A crowded live aura row spills onto neighboring cards during a drag                                             | src/react/stories/ExoticBoard.stories.tsx:755 (AuraSlot)                     |    26 |     1 | low      |
| D76 | Reopening a window can send keyboard focus above the visible page                                               | src/react/stories/DesktopControls.stories.tsx:272 (ControlsDesktop)          |    26 |     1 | low      |
| D77 | Keyboard close and reopen lose their focus handoff when the desktop is rendered in a shadow root                | src/react/stories/DesktopControls.stories.tsx:232 (ControlsDesktop)          |    27 |     1 | low      |
| D78 | The split-on-drop story cannot scroll to an offscreen pane during a touch drag                                  | src/react/stories/DropOnEdge.stories.tsx:138 (SplitOnDrop)                   |    28 |     1 | low      |
| D79 | The overlap desktop ignores its declared 440 × 400 size                                                         | src/react/stories/DesktopOverlap.stories.tsx:119 (DropOnTop)                 |    29 |     1 | medium   |
| D80 | The hand's drop outline tracks the placeholder instead of the live dock                                         | src/react/stories/ExoticBoard.stories.tsx:928 (Band)                         |    29 |     2 | low      |
| D81 | A crowded aura row can lose its append drop position                                                            | src/react/stories/ExoticBoard.stories.tsx:730 (AuraSlot)                     |    29 |     1 | low      |
| D82 | Canceling an attached-aura drag drops focus from the original tab                                               | src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)                     |    31 |     1 | low      |
| D83 | A dragged window can cover the Drop on Top instructions                                                         | src/react/stories/DesktopOverlap.stories.tsx:44 (useOverlapStore)            |    31 |     1 | low      |
| D84 | Title bars covered by another window in the overlap demo still receive keyboard focus                           | src/react/stories/DesktopOverlap.stories.tsx:123 (DropOnTop)                 |    32 |     1 | medium   |
| D85 | A touch swipe that starts on a land in the land row starts a card drag instead of scrolling the story           | src/react/stories/ExoticBoard.stories.tsx:437 (makeStore)                    |    33 |     1 | medium   |
| D86 | An aura can be moved from the hand to the field without its mana cost being paid                                | src/react/stories/ExoticBoard.stories.tsx:279 (canPlay)                      |    33 |     1 | medium   |
| D87 | Stoplights move ahead of their windows when zooming                                                             | src/react/stories/DesktopControls.stories.tsx:314 (ControlsDesktop)          |    34 |     1 | low      |
| D88 | Table cards still ease toward a new box on every animation frame of a turn                                      | src/react/stories/ExoticBoard.stories.tsx:931 (Band)                         |    34 |     1 | low      |
