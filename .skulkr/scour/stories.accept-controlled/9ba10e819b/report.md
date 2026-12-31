# stories.accept-controlled: saturation

Repeated blind reviews of the area `stories.accept-controlled` (8 files, 1423 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: the next defect would cost about $0.56, over the limit of $0.42 (4× the $0.11 going rate). The next defect should cost about $0.56. `skulkr ledger report stories.accept-controlled` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.31 |    $0.05 |     1.9 |
|   2 | codex  |        8 |   3 |        9 |   4 |   5 |        9.8 |    0.8 |     8.2% | $0.57 |    $0.10 |     2.5 |
|   3 | codex  |        6 |   2 |       11 |   6 |   0 |       21.0 |   10.0 |    23.8% | $0.43 |    $0.12 |     1.5 |
|   4 | codex  |        5 |   1 |       12 |   7 |   0 |       27.8 |   15.8 |    24.2% | $0.42 |    $0.14 |     1.5 |
|   5 | codex  |        6 |   1 |       13 |   7 |   1 |       21.4 |    8.4 |    19.8% | $0.52 |    $0.17 |     2.4 |
|   6 | codex  |        3 |   3 |       16 |  10 |   1 |       34.8 |   18.8 |    26.7% | $0.38 |    $0.16 |     1.8 |
|   7 | codex  |        2 |   1 |       17 |  10 |   2 |       38.4 |   21.4 |    24.7% | $0.41 |    $0.18 |     2.0 |
|   8 | codex  |        3 |   1 |       18 |  10 |   2 |       39.9 |   21.9 |    23.1% | $0.44 |    $0.19 |     2.5 |
|   9 | codex  |        5 |   3 |       21 |  12 |   3 |       42.3 |   21.3 |    24.6% | $0.40 |    $0.19 |     1.9 |
|  10 | codex  |        5 |   1 |       22 |  12 |   3 |       43.6 |   21.6 |    22.7% | $0.38 |    $0.19 |     1.8 |
|  11 | codex  |        2 |   1 |       23 |  13 |   3 |       48.6 |   25.6 |    24.4% | $0.40 |    $0.20 |     2.0 |
|  12 | codex  |        4 |   2 |       25 |  14 |   4 |       47.5 |   22.5 |    24.6% | $0.56 |    $0.21 |     2.7 |
|  13 | codex  |        5 |   3 |       28 |  15 |   6 |       45.3 |   17.3 |    23.8% | $0.45 |    $0.20 |     2.3 |
|  14 | codex  |        4 |   2 |       30 |  15 |   8 |       43.1 |   13.1 |    22.0% | $0.42 |    $0.20 |     2.2 |
|  15 | codex  |        4 |   2 |       32 |  16 |   8 |       46.9 |   14.9 |    22.3% | $0.45 |    $0.20 |     2.2 |
|  16 | codex  |        4 |   0 |       32 |  16 |   5 |       56.0 |   24.0 |    21.6% | $0.40 |    $0.22 |     2.2 |
|  17 | codex  |        2 |   2 |       34 |  18 |   5 |       64.5 |   30.5 |    23.8% | $0.45 |    $0.22 |     2.1 |
|  18 | codex  |        3 |   2 |       36 |  19 |   6 |       64.4 |   28.4 |    24.1% | $0.51 |    $0.22 |     2.7 |
|  19 | codex  |        2 |   1 |       37 |  19 |   7 |       61.4 |   24.4 |    23.4% | $0.43 |    $0.23 |     2.0 |
|  20 | codex  |        2 |   1 |       38 |  20 |   6 |       69.7 |   31.7 |    24.2% | $0.42 |    $0.23 |     1.7 |
|  21 | codex  |        3 |   2 |       40 |  22 |   6 |       78.4 |   38.4 |    25.8% | $0.45 |    $0.23 |     1.9 |
|  22 | codex  |        2 |   1 |       41 |  22 |   7 |       74.0 |   33.0 |    25.1% | $0.48 |    $0.24 |     2.4 |
|  23 | codex  |        2 |   1 |       42 |  22 |   8 |       70.9 |   28.9 |    24.5% | $0.39 |    $0.24 |     1.7 |
|  24 | codex  |        3 |   2 |       44 |  24 |   8 |       78.5 |   34.5 |    25.9% | $0.43 |    $0.24 |     2.1 |
|  25 | codex  |        1 |   1 |       45 |  25 |   8 |       82.5 |   37.5 |    26.8% | $0.52 |    $0.25 |     2.4 |
|  26 | codex  |        1 |   1 |       46 |  26 |   8 |       86.6 |   40.6 |    27.6% | $0.46 |    $0.25 |     2.1 |
|  27 | codex  |        2 |   1 |       47 |  26 |   9 |       83.2 |   36.2 |    26.9% | $0.46 |    $0.25 |     2.0 |
|  28 | codex  |        2 |   1 |       48 |  26 |  10 |       80.6 |   32.6 |    26.3% | $0.60 |    $0.26 |     2.8 |
|  29 | codex  |        1 |   0 |       48 |  26 |   9 |       84.3 |   36.3 |    26.2% | $0.47 |    $0.27 |     2.3 |
|  30 | codex  |        3 |   2 |       50 |  28 |   8 |       97.4 |   47.4 |    27.5% | $0.49 |    $0.27 |     3.1 |
|  31 | codex  |        2 |   0 |       50 |  26 |  10 |       82.7 |   32.7 |    24.6% | $0.52 |    $0.28 |     3.5 |
|  32 | codex  |        2 |   1 |       51 |  27 |  10 |       86.3 |   35.3 |    25.1% | $0.59 |    $0.29 |     3.8 |
|  33 | codex  |        2 |   2 |       53 |  29 |  10 |       93.8 |   40.8 |    26.5% | $0.50 |    $0.29 |     3.3 |
|  34 | codex  |        1 |   1 |       54 |  30 |  10 |       97.7 |   43.7 |    27.2% | $0.42 |    $0.29 |     2.5 |
|  35 | codex  |        1 |   0 |       54 |  29 |  11 |       91.1 |   37.1 |    26.0% | $0.45 |    $0.30 |     2.8 |
|  36 | codex  |        2 |   0 |       54 |  28 |  11 |       88.6 |   34.6 |    24.7% | $0.56 |    $0.31 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        3 |        3.0 |    0.0 |    10.0% |       – |
| all sources | Chao2     |        36 |       54 |       36.0 |   34.6 |    24.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                                                                                    | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Closing a focused pane transfers focus in the announcements story                                            | src/react/stories/Announcements.stories.tsx:136 (LiveRegion)                                                             |     1 |     5 | low      |
| D2  | The keyboard-step input can disable the demo’s arrow keys                                                    | src/react/stories/AffordanceTuning.stories.tsx:117 (Tuning)                                                              |     1 |     5 | low      |
| D3  | Negative hit padding can remove the pointer hit area                                                         | src/react/stories/AffordanceTuning.stories.tsx:106 (Tuning)                                                              |     1 |     5 | low      |
| D4  | The canvas paints at one backing pixel per CSS pixel on high-density displays                                | src/react/stories/CanvasHost.stories.tsx:71 (Scene)                                                                      |     1 |     4 | low      |
| D5  | The sidebar can be resized out of reach while it still holds Files                                           | src/react/stories/CollapsePolicy.stories.tsx:115 (Workspace)                                                             |     1 |     1 | medium   |
| D6  | Repeatedly adding rows hides the new content in the content-sizing demo                                      | src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)                                                        |     1 |     5 | low      |
| D7  | On narrow screens, the accept-policy boards place drop targets where a touch drag cannot reach them          | src/react/stories/AcceptPolicy.stories.tsx:157 (Board)                                                                   |     2 |     1 | medium   |
| D8  | In Lenient, accepting a third pane can push out a pane that was already visible                              | src/react/stories/AcceptPolicy.stories.tsx:196 (WideningTheCap)                                                          |     2 |     1 | low      |
| D9  | The fade effect makes the channel values themselves hard to read                                             | src/react/stories/Channels.stories.tsx:57 (Card)                                                                         |     2 |     2 | low      |
| D10 | The widening story's instructions miscount which pane bypasses the capacity cap                              | src/react/stories/AcceptPolicy.stories.tsx:196 (WideningTheCap)                                                          |     3 |     1 | low      |
| D11 | Send to front does nothing for two of the three initial panes, and shows no feedback                         | src/react/stories/Announcements.stories.tsx:85 (Controls)                                                                |     3 |     1 | low      |
| D12 | Choosing a collapse policy removes the select that has focus, so keyboard focus is lost                      | src/react/stories/CollapsePolicy.stories.tsx:151 (SidebarThatShuts)                                                      |     4 |     1 | low      |
| D13 | The withheld banner presents a prospective drop as if it were a committed capacity result                    | src/react/stories/AcceptPolicy.stories.tsx:78 (Withheld)                                                                 |     5 |     1 | low      |
| D14 | Receding cards get higher stacking levels the farther away they are, so distant cards paint over nearer ones | src/react/stories/Channels.stories.tsx:37 (recedeStrategy.layout)                                                        |     6 |     5 | low      |
| D15 | Resizing the sidebar can grow it until the main drop target disappears                                       | src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)                                                             |     6 |     2 | medium   |
| D16 | Vertical overflow in the content-sized dock produces horizontal scrolling                                    | src/react/stories/ContentSizing.stories.tsx:86 (ContentSizedDock)                                                        |     6 |     2 | low      |
| D17 | Turning announcements back on brings back an old message about an earlier action                             | src/react/stories/Announcements.stories.tsx:122 (LiveRegion)                                                             |     7 |     1 | low      |
| D18 | The tuning readout rounds away fractional keyboard steps, so the step value shown is not the one in use      | src/react/stories/AffordanceTuning.stories.tsx:71 (widthOf)                                                              |     8 |     3 | low      |
| D19 | Move announcements name docks that the story never identifies to the user                                    | src/react/stories/Announcements.stories.tsx:35 (makeStore)                                                               |     9 |     1 | low      |
| D20 | The sidebar resize handle has no visible seam, so the resize affordance cannot be seen                       | src/react/stories/CollapsePolicy.stories.tsx:115 (Workspace)                                                             |     9 |     1 | low      |
| D21 | The content-sizing demo's resize controls are invisible                                                      | src/react/stories/ContentSizing.stories.tsx:88 (ContentSizedDock)                                                        |     9 |     1 | low      |
| D22 | The announcement story's instructions tell the user to trigger a reorder in a way that does not produce one  | src/react/stories/Announcements.stories.tsx:140 (LiveRegion)                                                             |    10 |     1 | low      |
| D23 | A palette with a fixed height can paint over the palette that follows it                                     | src/react/stories/ContentSizing.stories.tsx:64 (ContentSizedDock)                                                        |    11 |     2 | medium   |
| D24 | The announcements story treats pane selection as if it were keyboard focus                                   | src/react/stories/Announcements.stories.tsx:145 (LiveRegion)                                                             |    12 |     3 | low      |
| D25 | The overlay story gives the wrong reason why its labels do not intercept gestures                            | src/react/stories/AffordanceTuning.stories.tsx:213 (LayoutOverlay)                                                       |    12 |     3 | low      |
| D26 | Close and move controls stay enabled when no pane is selected                                                | src/react/stories/Announcements.stories.tsx:77 (Controls)                                                                |    13 |     4 | low      |
| D27 | Releasing a palette that is already content-sized still writes a new placement                               | src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)                                                        |    13 |     1 | low      |
| D28 | The card count controls stay enabled at their minimum and maximum                                            | src/react/stories/Channels.stories.tsx:77 (RecedingRow)                                                                  |    13 |     2 | low      |
| D29 | The tuning inputs mark decimal values as invalid, yet the demo applies those values anyway                   | src/react/stories/AffordanceTuning.stories.tsx:112 (Tuning)                                                              |    14 |     3 | low      |
| D30 | The controlled placement story's instructions promise proposals beyond how far the seam can actually travel  | src/react/stories/Controlled.stories.tsx:90 (Placement)                                                                  |    14 |     1 | low      |
| D31 | The channels row clips the last card's right border and every card's bottom border                           | src/react/stories/Channels.stories.tsx:92 (RecedingRow)                                                                  |    15 |     1 | low      |
| D32 | The second gutter can pin Palette 2 to a fixed size, and nothing restores its content sizing                 | src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)                                                        |    15 |     1 | low      |
| D33 | Keyboard reorder disables the toolbar button that has focus                                                  | src/react/stories/Announcements.stories.tsx:99 (Controls)                                                                |    17 |     5 | medium   |
| D34 | Releasing a palette leaves a placement value that changes on JSON round-trip                                 | src/react/stories/ContentSizing.stories.tsx:80 (ReleaseSize)                                                             |    17 |     1 | low      |
| D35 | Refused resize proposals reflect individual pointer events instead of the seam's traveled distance           | src/react/stories/Controlled.stories.tsx:75 (Placement)                                                                  |    18 |     2 | medium   |
| D36 | Rounding each committed resize can discard slow fractional pointer movement                                  | src/react/stories/Controlled.stories.tsx:78 (Placement)                                                                  |    18 |     2 | low      |
| D37 | Keyboard resizing moves overlay labels ahead of the panes they label                                         | src/react/stories/AffordanceTuning.stories.tsx:210 (LayoutOverlay)                                                       |    19 |     1 | low      |
| D38 | Refilling a sidebar that was resized while empty can leave its panes clipped below the occupied minimum      | src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)                                                             |    20 |     1 | medium   |
| D39 | Resizing can shrink the empty main column until it is no longer available as a drop destination              | src/react/stories/CollapsePolicy.stories.tsx:139 (Workspace)                                                             |    21 |     1 | medium   |
| D40 | Under the stay policy, a seam gesture can shrink the sidebar until its drop area is gone                     | src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)                                                             |    21 |     2 | medium   |
| D41 | The Refusing zone displays an invalid acceptPolicy example                                                   | src/react/stories/AcceptPolicy.stories.tsx:165 (Board)                                                                   |    22 |     1 | low      |
| D42 | The capped content-width story gives its second note zero width                                              | src/react/stories/ContentSizing.stories.tsx:233 (makeNoteRow)                                                            |    23 |     1 | low      |
| D43 | An accepted drop at the end of Lenient gives no warning that the dragged pane will disappear                 | src/react/stories/AcceptPolicy.stories.tsx:77 (Withheld)                                                                 |    24 |     1 | medium   |
| D44 | The sidebar can reopen wider than the stored width the story promises to restore                             | src/react/stories/CollapsePolicy.stories.tsx:193 (SidebarThatShuts)                                                      |    24 |     1 | low      |
| D45 | Changing the sidebar collapse policy discards the experiment's layout                                        | src/react/stories/CollapsePolicy.stories.tsx:151 (SidebarThatShuts)                                                      |    25 |     3 | low      |
| D46 | The controlled placement story rounds the width before writing it back                                       | src/react/stories/Controlled.stories.tsx:78 (Placement)                                                                  |    26 |     5 | low      |
| D47 | Accept and reject hover feedback relies on color alone                                                       | src/react/stories/AcceptPolicy.stories.tsx:132 (AcceptZone)                                                              |    27 |     1 | low      |
| D48 | The grid collapse demo puts the right-hand drop target offscreen on phones                                   | src/react/stories/CollapsePolicy.stories.tsx:218 (Board)                                                                 |    28 |     1 | low      |
| D49 | The canvas example leaves its root in the mounted lifecycle state                                            | src/react/stories/CanvasHost.stories.tsx:26 (makeStore)                                                                  |    30 |     2 | low      |
| D50 | The content-sizing examples leave both roots unable to hide                                                  | src/react/stories/ContentSizing.stories.tsx:25 (makeDock), src/react/stories/ContentSizing.stories.tsx:226 (makeNoteRow) |    30 |     2 | low      |
| D51 | The card-count controls lose keyboard focus when the count reaches its minimum or maximum                    | src/react/stories/Channels.stories.tsx:81 (RecedingRow)                                                                  |    32 |     1 | low      |
| D52 | Widening the shelf makes two pinned badges paint over one another                                            | src/react/stories/ContentSizing.stories.tsx:371 (WithheldCard)                                                           |    33 |     1 | low      |
| D53 | The imperative width-only example leaves its root unshown                                                    | src/react/stories/ContentSizing.stories.tsx:304 (WidthOnlyFill)                                                          |    33 |     2 | low      |
| D54 | Leaving Width Only Fill unregisters the imperative pane twice                                                | src/react/stories/ContentSizing.stories.tsx:311 (WidthOnlyFill)                                                          |    34 |     3 | medium   |
