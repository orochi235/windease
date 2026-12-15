# stories.accept-controlled: saturation

Repeated blind reviews of the area `stories.accept-controlled` (8 files, 1423 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report stories.accept-controlled` rewrites this file from the ledger.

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
|  10 | codex  |        5 |   1 |       22 |  12 |   3 |       43.6 |   21.6 |    22.3% | $0.38 |    $0.19 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       17.2 |    7.2 |    28.6% |       – |
| all sources | Chao2     |        10 |       22 |       10.0 |   21.6 |    22.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                               | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | Closing a focused pane transfers focus in the announcements story                                            | src/react/stories/Announcements.stories.tsx:136 (LiveRegion)        |     1 |     6 | low      |
| D2  | The keyboard-step input can disable the demo’s arrow keys                                                    | src/react/stories/AffordanceTuning.stories.tsx:117 (Tuning)         |     1 |     5 | low      |
| D3  | Negative hit padding can remove the pointer hit area                                                         | src/react/stories/AffordanceTuning.stories.tsx:106 (Tuning)         |     1 |     5 | low      |
| D4  | The canvas paints at one backing pixel per CSS pixel on high-density displays                                | src/react/stories/CanvasHost.stories.tsx:71 (Scene)                 |     1 |     4 | low      |
| D5  | The sidebar can be resized out of reach while it still holds Files                                           | src/react/stories/CollapsePolicy.stories.tsx:115 (Workspace)        |     1 |     1 | low      |
| D6  | Repeatedly adding rows hides the new content in the content-sizing demo                                      | src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)   |     1 |     5 | low      |
| D7  | On narrow screens, the accept-policy boards place drop targets where a touch drag cannot reach them          | src/react/stories/AcceptPolicy.stories.tsx:157 (Board)              |     2 |     1 | medium   |
| D8  | In Lenient, accepting a third pane can push out a pane that was already visible                              | src/react/stories/AcceptPolicy.stories.tsx:196 (WideningTheCap)     |     2 |     1 | low      |
| D9  | The fade effect makes the channel values themselves hard to read                                             | src/react/stories/Channels.stories.tsx:57 (Card)                    |     2 |     2 | low      |
| D10 | The widening story's instructions miscount which pane bypasses the capacity cap                              | src/react/stories/AcceptPolicy.stories.tsx:196 (WideningTheCap)     |     3 |     1 | low      |
| D11 | Send to front does nothing for two of the three initial panes, and shows no feedback                         | src/react/stories/Announcements.stories.tsx:85 (Controls)           |     3 |     1 | low      |
| D12 | Choosing a collapse policy removes the select that has focus, so keyboard focus is lost                      | src/react/stories/CollapsePolicy.stories.tsx:151 (SidebarThatShuts) |     4 |     1 | low      |
| D13 | The withheld banner presents a prospective drop as if it were a committed capacity result                    | src/react/stories/AcceptPolicy.stories.tsx:78 (Withheld)            |     5 |     1 | low      |
| D14 | Receding cards get higher stacking levels the farther away they are, so distant cards paint over nearer ones | src/react/stories/Channels.stories.tsx:37 (recedeStrategy.layout)   |     6 |     5 | low      |
| D15 | Resizing the sidebar can grow it until the main drop target disappears                                       | src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)        |     6 |     2 | medium   |
| D16 | Vertical overflow in the content-sized dock produces horizontal scrolling                                    | src/react/stories/ContentSizing.stories.tsx:86 (ContentSizedDock)   |     6 |     2 | low      |
| D17 | Turning announcements back on brings back an old message about an earlier action                             | src/react/stories/Announcements.stories.tsx:122 (LiveRegion)        |     7 |     1 | low      |
| D18 | The tuning readout rounds away fractional keyboard steps, so the step value shown is not the one in use      | src/react/stories/AffordanceTuning.stories.tsx:71 (widthOf)         |     8 |     3 | low      |
| D19 | Move announcements name docks that the story never identifies to the user                                    | src/react/stories/Announcements.stories.tsx:35 (makeStore)          |     9 |     1 | low      |
| D20 | The sidebar resize handle has no visible seam, so the resize affordance cannot be seen                       | src/react/stories/CollapsePolicy.stories.tsx:115 (Workspace)        |     9 |     1 | low      |
| D21 | The content-sizing demo's resize controls are invisible                                                      | src/react/stories/ContentSizing.stories.tsx:88 (ContentSizedDock)   |     9 |     1 | low      |
| D22 | The announcement story's instructions tell the user to trigger a reorder in a way that does not produce one  | src/react/stories/Announcements.stories.tsx:140 (LiveRegion)        |    10 |     1 | low      |
