# stories.desktop-board: saturation

Repeated blind reviews of the area `stories.desktop-board` (4 files, 1521 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D52 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report stories.desktop-board` rewrites this file from the ledger.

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
|   6 | codex  |        5 |   1 |       22 |   7 |   4 |       27.1 |    5.1 |    11.6% | $0.37 |    $0.11 |     2.1 |
|   7 | codex  |        4 |   4 |       26 |  11 |   4 |       39.0 |   13.0 |    18.5% | $0.45 |    $0.11 |     2.6 |
|   8 | codex  |        4 |   3 |       29 |  13 |   5 |       43.8 |   14.8 |    20.5% | $0.45 |    $0.11 |     2.2 |
|   9 | codex  |        5 |   3 |       32 |  16 |   3 |       69.9 |   37.9 |    24.7% | $0.47 |    $0.12 |     2.6 |
|  10 | codex  |        4 |   1 |       33 |  15 |   5 |       53.3 |   20.3 |    21.2% | $0.41 |    $0.13 |     2.2 |
|  11 | codex  |        6 |   3 |       36 |  17 |   5 |       62.3 |   26.3 |    22.3% | $0.52 |    $0.13 |     2.5 |
|  12 | codex  |        5 |   3 |       39 |  19 |   6 |       66.6 |   27.6 |    23.3% | $0.44 |    $0.13 |     2.4 |
|  13 | codex  |        4 |   2 |       41 |  20 |   6 |       71.8 |   30.8 |    23.5% | $0.45 |    $0.14 |     2.4 |
|  14 | codex  |        6 |   4 |       45 |  23 |   6 |       85.9 |   40.9 |    25.4% | $0.48 |    $0.13 |     4.7 |
|  15 | codex  |        7 |   3 |       48 |  24 |   7 |       86.4 |   38.4 |    24.5% | $0.54 |    $0.14 |     4.5 |
|  16 | codex  |        6 |   3 |       51 |  27 |   6 |      108.0 |   57.0 |    26.2% | $0.41 |    $0.14 |     2.9 |
|  17 | codex  |        4 |   4 |       55 |  31 |   6 |      130.4 |   75.4 |    29.1% | $0.54 |    $0.14 |     2.7 |
|  18 | codex  |        5 |   4 |       59 |  34 |   7 |      137.0 |   78.0 |    30.5% | $0.58 |    $0.14 |     3.5 |
|  19 | codex  |        6 |   2 |       61 |  33 |   9 |      118.3 |   57.3 |    27.9% | $0.62 |    $0.14 |     3.6 |
|  20 | codex  |        5 |   2 |       63 |  35 |   7 |      146.1 |   83.1 |    28.6% | $0.59 |    $0.15 |     3.3 |
|  21 | codex  |        5 |   2 |       65 |  35 |   9 |      129.8 |   64.8 |    27.3% | $0.57 |    $0.15 |     4.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       22.5 |    8.5 |    26.9% |       – |
| all sources | Chao2     |        21 |       65 |       21.0 |   64.8 |    27.3% |       – |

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
| D8  | A quick double-click on a land credits mana twice for one turn                                                  | src/react/stories/ExoticBoard.stories.tsx:718 (CardFace)                     |     1 |     4 | medium   |
| D9  | Moving tapped lands out of the land row lets their mana be counted repeatedly                                   | src/react/stories/ExoticBoard.stories.tsx:720 (CardFace)                     |     1 |     3 | medium   |
| D10 | The lightbox allows keyboard actions on the board behind it                                                     | src/react/stories/ExoticBoard.stories.tsx:1017 (Lightbox)                    |     1 |     3 | medium   |
| D11 | Turning off window controls can leave an already-shaded window stranded with no way to unshade it               | src/react/stories/DesktopControls.stories.tsx:78 (useControlsStore)          |     2 |     3 | low      |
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
| D24 | When units overlap, an aura dropped on the visible target attaches to the unit behind it                        | src/react/stories/ExoticBoard.stories.tsx:660 (AuraSlot)                     |     7 |     2 | medium   |
| D25 | Card faces have no standard keyboard action that opens the lightbox                                             | src/react/stories/ExoticBoard.stories.tsx:766 (CardFace)                     |     7 |     1 | low      |
| D26 | A second close request silently replaces the confirmation still pending from the first                          | src/react/stories/DesktopControls.stories.tsx:137 (ControlsDesktop)          |     7 |     2 | low      |
| D27 | Existing aura tabs stretch to their host's full height while another aura is being dragged                      | src/react/stories/ExoticBoard.stories.tsx:659 (AuraSlot)                     |     8 |     5 | medium   |
| D28 | The card lightbox cuts off the card in narrow portrait viewports                                                | src/react/stories/ExoticBoard.stories.tsx:1121 (Lightbox)                    |     8 |     1 | low      |
| D29 | Opponent cards block reordering by pointer but allow the same move from the keyboard                            | src/react/stories/ExoticBoard.stories.tsx:811 (Band)                         |     8 |     1 | low      |
| D30 | The deal documentation states the wrong rule for which drops a row accepts                                      | src/react/stories/ExoticBoard.stories.tsx:156 (DEAL)                         |     9 |     1 | low      |
| D31 | The card's tap toggle does not tell assistive technology whether the card is tapped                             | src/react/stories/ExoticBoard.stories.tsx:763 (CardFace)                     |     9 |     1 | low      |
| D32 | Closing and then reopening a window from the keyboard loses keyboard focus                                      | src/react/stories/DesktopControls.stories.tsx:139 (ControlsDesktop)          |     9 |     3 | medium   |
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
