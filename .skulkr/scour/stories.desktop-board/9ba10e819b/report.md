# stories.desktop-board: saturation

Repeated blind reviews of the area `stories.desktop-board` (3 files, 1521 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (12.2%). The next defect should cost about $0.28. `skulkr scour report stories.desktop-board` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.21 |    $0.02 |     1.5 |
|   2 | codex  |       12 |   3 |       13 |   4 |   9 |       13.4 |    0.4 |     3.3% | $0.46 |    $0.05 |     1.7 |
|   3 | codex  |       15 |   4 |       17 |   6 |   2 |       23.0 |    6.0 |    12.2% | $0.59 |    $0.07 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       17 |       23.0 |    6.0 |    12.2% |       – |
| all sources | Chao2     |         3 |       17 |        3.0 |    6.0 |    12.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | Closing a minimized window in confirm mode hides the confirmation buttons                         | src/react/stories/DesktopControls.stories.tsx:115 (chrome)          |     1 |     3 | medium   |
| D2  | Changing the close action can leave an old confirmation on a reopened window                      | src/react/stories/DesktopControls.stories.tsx:143 (ControlsDesktop) |     1 |     3 | low      |
| D3  | Two split preview stories share one native radio group                                            | src/react/stories/DropOnEdge.stories.tsx:139 (SplitOnDrop)          |     1 |     1 | low      |
| D4  | The opening deal removes undealt cards from the library                                           | src/react/stories/ExoticBoard.stories.tsx:186 (deal)                |     1 |     3 | medium   |
| D5  | Costed cards can be played with an empty mana pool                                                | src/react/stories/ExoticBoard.stories.tsx:1078 (DuelBoard)          |     1 |     3 | medium   |
| D6  | An aura can be played directly into a table row                                                   | src/react/stories/ExoticBoard.stories.tsx:787 (Band)                |     1 |     3 | medium   |
| D7  | Dragging a resting aura tab moves its host unit                                                   | src/react/stories/ExoticBoard.stories.tsx:650 (AuraSlot)            |     1 |     3 | medium   |
| D8  | A quick double-click on a land credits mana twice for one turn                                    | src/react/stories/ExoticBoard.stories.tsx:718 (CardFace)            |     1 |     3 | medium   |
| D9  | Moving tapped lands out of the land row lets their mana be counted repeatedly                     | src/react/stories/ExoticBoard.stories.tsx:720 (CardFace)            |     1 |     3 | medium   |
| D10 | The lightbox allows keyboard actions on the board behind it                                       | src/react/stories/ExoticBoard.stories.tsx:1017 (Lightbox)           |     1 |     3 | medium   |
| D11 | Turning off window controls can leave an already-shaded window stranded with no way to unshade it | src/react/stories/DesktopControls.stories.tsx:78 (useControlsStore) |     2 |     1 | low      |
| D12 | Inside a newly created column, the edge-drop instructions describe the directions backwards       | src/react/stories/DropOnEdge.stories.tsx:103 (SplitOnDrop)          |     2 |     2 | low      |
| D13 | Opponent units are highlighted as aura targets but then refuse the drop                           | src/react/stories/ExoticBoard.stories.tsx:634 (AuraSlot)            |     2 |     2 | low      |
| D14 | The whole pane body acts as a drag handle, so pointer-down anywhere in a pane starts a drag       | src/react/stories/DropOnEdge.stories.tsx:96 (SplitOnDrop)           |     3 |     1 | low      |
| D15 | Touch swipes across hand cards start a card drag instead of scrolling the hand                    | src/react/stories/ExoticBoard.stories.tsx:343 (makeStore)           |     3 |     1 | medium   |
| D16 | Units enlarged in the lightbox lose the clearance reserved for their power badge                  | src/react/stories/ExoticBoard.stories.tsx:1035 (Lightbox)           |     3 |     1 | low      |
| D17 | A scrolled hand accepts cards dropped onto the pile rail                                          | src/react/stories/ExoticBoard.stories.tsx:845 (YourHand)            |     3 |     1 | medium   |
