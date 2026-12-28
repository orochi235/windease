# stories.custom-desktop: saturation

Repeated blind reviews of the area `stories.custom-desktop` (6 files, 1611 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.41, or 40 occasions have run.
Stopped: D90 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr ledger report stories.custom-desktop` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.30 |    $0.02 |     1.9 |
|   2 | codex  |       13 |   3 |       15 |   5 |  10 |       15.6 |    0.6 |     4.0% | $0.52 |    $0.05 |     2.5 |
|   3 | codex  |       12 |   4 |       19 |   7 |   6 |       21.7 |    2.7 |    10.2% | $0.55 |    $0.07 |     2.1 |
|   4 | codex  |        9 |   9 |       28 |  16 |   6 |       44.0 |   16.0 |    27.8% | $0.49 |    $0.07 |     2.7 |
|   5 | codex  |       10 |   3 |       31 |  12 |  13 |       35.4 |    4.4 |    13.9% | $0.57 |    $0.08 |     3.4 |
|   6 | codex  |        8 |   4 |       35 |  15 |  11 |       43.5 |    8.5 |    18.1% | $0.44 |    $0.08 |     2.5 |
|   7 | codex  |        7 |   7 |       42 |  22 |  11 |       60.9 |   18.9 |    26.6% | $0.50 |    $0.08 |     2.7 |
|   8 | codex  |        7 |   3 |       45 |  21 |  15 |       57.9 |   12.9 |    22.4% | $0.53 |    $0.09 |     2.8 |
|   9 | codex  |        8 |   3 |       48 |  21 |  16 |       60.3 |   12.2 |    20.5% | $0.56 |    $0.09 |     4.4 |
|  10 | codex  |        6 |   2 |       50 |  22 |  16 |       63.6 |   13.6 |    20.6% | $0.50 |    $0.10 |     4.7 |
|  11 | codex  |        6 |   2 |       52 |  24 |  14 |       70.7 |   18.7 |    21.9% | $0.55 |    $0.11 |     3.0 |
|  12 | codex  |        5 |   5 |       57 |  29 |  14 |       84.5 |   27.5 |    25.9% | $0.60 |    $0.11 |     3.3 |
|  13 | codex  |        6 |   6 |       63 |  35 |  14 |      103.4 |   40.4 |    30.1% | $0.57 |    $0.11 |     3.2 |
|  14 | codex  |        6 |   5 |       68 |  39 |  15 |      115.1 |   47.1 |    32.0% | $0.64 |    $0.11 |     3.1 |
|  15 | codex  |        7 |   2 |       70 |  36 |  20 |      100.2 |   30.2 |    27.3% | $0.64 |    $0.11 |     4.1 |
|  16 | codex  |        5 |   3 |       73 |  39 |  18 |      112.6 |   39.6 |    28.9% | $0.62 |    $0.12 |     3.1 |
|  17 | codex  |        5 |   1 |       74 |  40 |  16 |      121.1 |   47.1 |    28.9% | $0.50 |    $0.12 |     2.3 |
|  18 | codex  |        4 |   2 |       76 |  41 |  17 |      122.7 |   46.7 |    28.7% | $0.64 |    $0.13 |     3.1 |
|  19 | codex  |        6 |   2 |       78 |  41 |  19 |      119.9 |   41.9 |    27.5% | $0.64 |    $0.13 |     3.2 |
|  20 | codex  |        3 |   3 |       81 |  44 |  19 |      129.4 |   48.4 |    29.0% | $0.40 |    $0.13 |     2.8 |
|  21 | codex  |        3 |   2 |       83 |  45 |  20 |      131.2 |   48.2 |    29.1% | $0.47 |    $0.14 |     2.3 |
|  22 | codex  |        4 |   2 |       85 |  45 |  22 |      128.9 |   43.9 |    28.3% | $0.50 |    $0.14 |     4.0 |
|  23 | codex  |        3 |   2 |       87 |  47 |  21 |      137.3 |   50.3 |    29.1% | $0.39 |    $0.14 |     1.7 |
|  24 | codex  |        1 |   0 |       87 |  47 |  20 |      139.9 |   52.9 |    29.1% | $0.43 |    $0.14 |     2.5 |
|  25 | codex  |        2 |   1 |       88 |  48 |  20 |      143.3 |   55.3 |    29.4% | $0.45 |    $0.15 |     2.3 |
|  26 | codex  |        4 |   1 |       89 |  48 |  20 |      144.4 |   55.4 |    28.7% | $0.42 |    $0.15 |     2.3 |
|  27 | codex  |        4 |   4 |       93 |  52 |  20 |      158.1 |   65.1 |    30.4% | $0.48 |    $0.15 |     2.4 |
|  28 | codex  |        3 |   1 |       94 |  51 |  22 |      151.0 |   57.0 |    29.2% | $0.55 |    $0.15 |     2.9 |
|  29 | codex  |        6 |   4 |       98 |  54 |  22 |      162.0 |   64.0 |    30.0% | $0.57 |    $0.15 |     3.0 |
|  30 | codex  |        5 |   2 |      100 |  55 |  22 |      166.5 |   66.5 |    29.7% | $0.68 |    $0.16 |     3.3 |
|  31 | codex  |        2 |   0 |      100 |  55 |  21 |      169.7 |   69.7 |    29.5% | $0.53 |    $0.16 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       19.4 |    8.4 |    32.7% |       – |
| all sources | Chao2     |        31 |      100 |       31.0 |   69.7 |    29.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                              | where                                                                     | first | codex | severity |
|------|-----------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1   | The custom seam accepts motion from a second pointer                                                                                                | src/react/stories/CustomSeam.stories.tsx:136 (GripSeam.onPointerMove)     |     1 |     3 | medium   |
| D2   | The imperative metadata button throws after its target is removed                                                                                   | src/react/stories/DeclarativePlayground.stories.tsx:121 (MixedProvenance) |     1 |     3 | medium   |
| D3   | Inactive tabs cannot be selected from the keyboard                                                                                                  | src/react/stories/DeclarativeDrop.stories.tsx:95 (Tabs)                   |     1 |     3 | medium   |
| D4   | An unfinished keyboard resize blocks the next pointer drag                                                                                          | src/react/stories/CustomSeam.stories.tsx:123 (GripSeam.onPointerDown)     |     1 |     2 | medium   |
| D5   | A card returning to the board can land in Later despite the stated Now rule                                                                         | src/react/stories/CustomStrategy.stories.tsx:58 (lanesStrategy.land)      |     1 |     3 | medium   |
| D6   | A second drop can create a nested group whose panes disappear                                                                                       | src/react/stories/DeclarativeDrop.stories.tsx:182 (Shelf.renderNested)    |     1 |     3 | high     |
| D7   | Stack bodies start one tab band too low                                                                                                             | src/react/stories/DeclarativeDrop.stories.tsx:179 (Shelf.renderNested)    |     1 |     1 | medium   |
| D8   | The custom resolver inserts beside the wrong tab when other tabs are withheld                                                                       | src/react/stories/DeclarativeDrop.stories.tsx:63 (noStackOnSlivers)       |     1 |     2 | medium   |
| D9   | The drop story describes a preset Panel example while mounting store-owned panes                                                                    | src/react/stories/DeclarativeDrop.stories.tsx:244 (DropIntent)            |     1 |     2 | low      |
| D10  | Panning and zooming the desktop also trigger browser wheel actions                                                                                  | src/react/stories/Desktop.stories.tsx:586 (FitDesktop.onWheel)            |     1 |     3 | medium   |
| D11  | Desktop pan treats line and page wheel deltas as pixels                                                                                             | src/react/stories/Desktop.stories.tsx:591 (FitDesktop.onWheel)            |     1 |     2 | medium   |
| D12  | The custom seam starts resizing on a secondary mouse press                                                                                          | src/react/stories/CustomSeam.stories.tsx:122 (GripSeam.onPointerDown)     |     1 |     2 | medium   |
| D13  | Turning minimization off can leave a window that is already minimized with no way to restore it                                                     | src/react/stories/Desktop.stories.tsx:228 (behaviorConfig)                |     2 |     2 | medium   |
| D14  | Switching minimize modes resets the whole desktop instead of only changing how windows are minimized                                                | src/react/stories/Desktop.stories.tsx:54 (useDesktopStore)                |     2 |     1 | medium   |
| D15  | Zoom anchored at the pointer measures from the outer edge of the frame border, so the anchor point drifts                                           | src/react/stories/Desktop.stories.tsx:590 (FitDesktop.onWheel)            |     2 |     1 | low      |
| D16  | The custom seam announces the wrong separator orientation                                                                                           | src/react/stories/CustomSeam.stories.tsx:171 (GripSeam)                   |     3 |     1 | low      |
| D17  | The promoted Panel snaps back to declared order after a keyboard reorder                                                                            | src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)     |     3 |     1 | medium   |
| D18  | A keyboard move between columns can make the moved pane disappear                                                                                   | src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)     |     3 |     1 | medium   |
| D19  | Dropping a fitted pane onto the desktop makes its content disappear                                                                                 | src/react/stories/Desktop.stories.tsx:610 (FitDesktop)                    |     3 |     1 | medium   |
| D20  | Pressing Enter while the pointer is still down can destroy the armed pane                                                                           | src/react/stories/CustomSeam.stories.tsx:152 (GripSeam)                   |     4 |     3 | medium   |
| D21  | Escape cancels the seam gesture but does not release pointer capture                                                                                | src/react/stories/CustomSeam.stories.tsx:100 (GripSeam)                   |     4 |     2 | low      |
| D22  | Reordering on the board can put a card ahead of the card it was dropped below                                                                       | src/react/stories/CustomStrategy.stories.tsx:80 (makeStore)               |     4 |     1 | medium   |
| D23  | Stack tabs are not linked to any tab panel                                                                                                          | src/react/stories/DeclarativeDrop.stories.tsx:114 (Tabs)                  |     4 |     3 | low      |
| D24  | Mixed-provenance panels can be dragged but snap back to their declared order                                                                        | src/react/stories/DeclarativePlayground.stories.tsx:67 (MixedProvenance)  |     4 |     3 | medium   |
| D25  | The imperative ordering example ignores imp-2's order without any warning                                                                           | src/react/stories/DeclarativePlayground.stories.tsx:52 (MixedProvenance)  |     4 |     1 | low      |
| D26  | Keyboard navigation announces positional names rather than the pane names shown on screen                                                           | src/react/stories/DeclarativePlayground.stories.tsx:207 (KeyboardNav)     |     4 |     2 | low      |
| D27  | Minimizing a window to an icon loses keyboard focus                                                                                                 | src/react/stories/Desktop.stories.tsx:121 (DesktopZone)                   |     4 |     2 | medium   |
| D28  | The pan story advertises pinch zoom on touchscreens but only handles wheel events                                                                   | src/react/stories/Desktop.stories.tsx:592 (FitDesktop)                    |     4 |     2 | low      |
| D29  | The seam of the Terminal, which is locked against destroy, can still be armed                                                                       | src/react/stories/CustomSeam.stories.tsx:241 (BuryWithUseGesture)         |     5 |     1 | low      |
| D30  | Reordering a board card can leave it at a row in the other lane                                                                                     | src/react/stories/CustomStrategy.stories.tsx:179 (PlacementKeys)          |     5 |     2 | medium   |
| D31  | Changing the Raise Policy control does not change the store, which keeps its original raise policy                                                  | src/react/stories/Desktop.stories.tsx:469 (RaiseDesktop)                  |     5 |     1 | medium   |
| D32  | After pointer capture is lost, the seam stays armed, so the pane can still be closed                                                                | src/react/stories/CustomSeam.stories.tsx:126 (GripSeam)                   |     6 |     1 | medium   |
| D33  | The custom seam stylesheet leaks into the board story and changes the width of both board frames                                                    | src/react/stories/CustomStrategy.stories.tsx:169 (PlacementKeys)          |     6 |     1 | medium   |
| D34  | Clicking a desktop disk reorders the shelf                                                                                                          | src/react/stories/Desktop.stories.tsx:264 (useBehaviorStore)              |     6 |     1 | low      |
| D35  | Changing the raise policy rebuilds the store and resets the window counters                                                                         | src/react/stories/Desktop.stories.tsx:457 (RaiseDesktop)                  |     6 |     1 | low      |
| D36  | A single pointer move can pass the close threshold without arming the seam                                                                          | src/react/stories/CustomSeam.stories.tsx:113 (GripSeam.move)              |     7 |     5 | medium   |
| D37  | The board previews a returning Later card in the wrong lane                                                                                         | src/react/stories/CustomStrategy.stories.tsx:43 (lanesStrategy.layout)    |     7 |     5 | medium   |
| D38  | The custom shelf resolver picks the wrong seam after a reorder                                                                                      | src/react/stories/DeclarativeDrop.stories.tsx:71 (noStackOnSlivers)       |     7 |     2 | medium   |
| D39  | The custom separators announce internal IDs instead of the panes they resize                                                                        | src/react/stories/CustomSeam.stories.tsx:182 (GripSeam)                   |     7 |     1 | low      |
| D40  | Raising a shaded window moves its focused toggle out of focus                                                                                       | src/react/stories/Desktop.stories.tsx:102 (RaiseOnFocus)                  |     7 |     1 | medium   |
| D41  | Part of the drawn minimize box hits the resize or drag affordance instead of minimize                                                               | src/react/stories/Desktop.stories.tsx:345 (behaviorChrome)                |     7 |     3 | medium   |
| D42  | The desktop tells users to scroll to win-3 though clipping disables that route                                                                      | src/react/stories/Desktop.stories.tsx:395 (BehaviorZone)                  |     7 |     1 | low      |
| D43  | Once armed, the custom seam stays armed when the drag is reversed back above its floor, so releasing still closes the pane                          | src/react/stories/CustomSeam.stories.tsx:109 (GripSeam)                   |     8 |     2 | medium   |
| D44  | Resizing a stack can clip its tab strip so that tabs end up out of pointer reach                                                                    | src/react/stories/DeclarativeDrop.stories.tsx:99 (Tabs)                   |     8 |     3 | medium   |
| D45  | Restoring a window from its icon does not raise it, so its controls can stay hidden behind another window                                           | src/react/stories/Desktop.stories.tsx:137 (DesktopWindow)                 |     8 |     3 | medium   |
| D46  | Raising a window added to the desktop moves the other windows                                                                                       | src/react/stories/Desktop.stories.tsx:363 (BehaviorZone)                  |     9 |     2 | medium   |
| D47  | A fitted desktop window can be dragged to where it can no longer be reached                                                                         | src/react/stories/Desktop.stories.tsx:546 (useFitStore)                   |     9 |     1 | medium   |
| D48  | Clicking a window's title bar in the Behavior story does not raise the window                                                                       | src/react/stories/Desktop.stories.tsx:387 (BehaviorZone)                  |     9 |     1 | medium   |
| D49  | Keyboard focus moves past the selected tab's panel because the panel is not a focus stop                                                            | src/react/stories/DeclarativeDrop.stories.tsx:141 (Tabs)                  |    10 |     1 | low      |
| D50  | The metadata button for the JSX-owned panel changes the store, but the panel keeps showing the old value until another action makes it render again | src/react/stories/DeclarativePlayground.stories.tsx:142 (MixedProvenance) |    10 |     1 | low      |
| D51  | After the raise policy is switched, a window that is already selected does not raise when it is focused again                                       | src/react/stories/Desktop.stories.tsx:489 (RaiseDesktop)                  |    11 |     1 | medium   |
| D52  | The custom seam ignores pointer movement that arrives with the pointer release, so the final position of the drag is lost                           | src/react/stories/CustomSeam.stories.tsx:133 (GripSeam)                   |    11 |     1 | low      |
| D53  | Closing the pane on the left can remove the seam that has the keyboard user's focus                                                                 | src/react/stories/CustomSeam.stories.tsx:195 (GripSeam)                   |    12 |     5 | medium   |
| D54  | The custom separator cannot jump to either advertised endpoint from the keyboard                                                                    | src/react/stories/CustomSeam.stories.tsx:188 (GripSeam)                   |    12 |     1 | low      |
| D55  | The remove button first removes the earliest-created imperative panel                                                                               | src/react/stories/DeclarativePlayground.stories.tsx:120 (MixedProvenance) |    12 |     1 | low      |
| D56  | The Behavior story describes icon minimize as rolling the window up in place                                                                        | src/react/stories/Desktop.stories.tsx:369 (BehaviorZone)                  |    12 |     2 | low      |
| D57  | The Raise Policy counter buttons are named only by their current numbers                                                                            | src/react/stories/Desktop.stories.tsx:453 (RaiseWindow)                   |    12 |     5 | low      |
| D58  | While one custom seam has a pane armed for destruction, a second seam can still grow that pane                                                      | src/react/stories/CustomSeam.stories.tsx:148 (GripSeam)                   |    13 |     4 | medium   |
| D59  | Dropping a lane's only card back where it was changes its stored order                                                                              | src/react/stories/CustomStrategy.stories.tsx:76 (boardDropIntent)         |    13 |     3 | low      |
| D60  | The stack's tab strip has no accessible name                                                                                                        | src/react/stories/DeclarativeDrop.stories.tsx:101 (Tabs)                  |    13 |     2 | low      |
| D61  | Raising a cascaded window resets the cascade, so the next added window starts the cascade over                                                      | src/react/stories/Desktop.stories.tsx:343 (BehaviorZone)                  |    13 |     2 | medium   |
| D62  | The Behavior story tells users to drag even when dragging is disabled                                                                               | src/react/stories/Desktop.stories.tsx:367 (BehaviorZone)                  |    13 |     1 | low      |
| D63  | Nothing on screen tells the three draggable JSX panes in Mixed Provenance apart                                                                     | src/react/stories/DeclarativePlayground.stories.tsx:100 (MixedProvenance) |    13 |     1 | low      |
| D64  | A second touch can move an armed custom seam off its floor, and releasing then closes the pane                                                      | src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)                   |    14 |     2 | medium   |
| D65  | The lane-switch buttons' names do not say which card they move                                                                                      | src/react/stories/CustomStrategy.stories.tsx:165 (PlacementKeys)          |    14 |     1 | low      |
| D66  | The split preview description says 'none' leaves drawing to the story, even for insert previews                                                     | src/react/stories/DeclarativeDrop.stories.tsx:302 (DropIntent)            |    14 |     1 | low      |
| D67  | Moving keyboard focus scrolls the Behavior desktop even in clip mode                                                                                | src/react/stories/Desktop.stories.tsx:348 (BehaviorZone)                  |    14 |     1 | medium   |
| D68  | The desktop minimize and restore buttons' names do not say which window they act on                                                                 | src/react/stories/Desktop.stories.tsx:139 (DesktopWindow)                 |    14 |     1 | low      |
| D69  | The final pointer sample, applied when the drag is released, can still animate the panes after the custom grip has stopped                          | src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)                   |    15 |     1 | low      |
| D70  | After keyboard focus scrolls the fitted desktop frame, zoom can jump away from the cursor because the anchor ignores the frame's scroll offset      | src/react/stories/Desktop.stories.tsx:626 (FitDesktop)                    |    15 |     1 | low      |
| D71  | Reordering a board card renders both its full chrome and its drag ghost at once                                                                     | src/react/stories/CustomStrategy.stories.tsx:55 (lanesStrategy.layout)    |    16 |     1 | low      |
| D72  | A quick release can miss the custom seam's destroy threshold, so the pane is not closed                                                             | src/react/stories/CustomSeam.stories.tsx:132 (GripSeam)                   |    16 |     1 | medium   |
| D73  | Clipped desktop windows keep their invisible controls in the Tab order                                                                              | src/react/stories/Desktop.stories.tsx:354 (BehaviorZone)                  |    16 |     2 | medium   |
| D74  | Ctrl-wheel zoom has no lower bound, so the whole fitted desktop can shrink to under one pixel                                                       | src/react/stories/Desktop.stories.tsx:630 (FitDesktop)                    |    17 |     1 | low      |
| D75  | The drop instructions name the wrong split edges for panes inside a vertical group                                                                  | src/react/stories/DeclarativeDrop.stories.tsx:294 (DropIntent)            |    18 |     1 | low      |
| D76  | Wheel zoom during a held resize breaks the mapping from pointer position to layout, so the resize goes wrong                                        | src/react/stories/Desktop.stories.tsx:630 (FitDesktop)                    |    18 |     1 | medium   |
| D77  | The custom seam keeps sampling pointer motion after the primary button is released, so it can still arm and close a pane                            | src/react/stories/CustomSeam.stories.tsx:148 (GripSeam.samplePointer)     |    19 |     1 | low      |
| D78  | The first Minimize button can take keyboard focus while another window covers it, and focusing it does not raise its window                         | src/react/stories/Desktop.stories.tsx:168 (DesktopZone)                   |    19 |     1 | medium   |
| D79  | Closing Editor with the keyboard drops focus from the replacement seam                                                                              | src/react/stories/CustomSeam.stories.tsx:144 (GripSeam)                   |    20 |     1 | medium   |
| D80  | A drop that preserves a card's row can change its stored order                                                                                      | src/react/stories/CustomStrategy.stories.tsx:87 (boardDropIntent)         |    20 |     5 | low      |
| D81  | Losing pointer capture leaves wheel input blocked after the resize ends                                                                             | src/react/stories/Desktop.stories.tsx:665 (FitDesktop)                    |    20 |     3 | low      |
| D82  | Closing a pane with the last keyboard seam leaves no seam to take focus, so focus drops to the document                                             | src/react/stories/CustomSeam.stories.tsx:145 (GripSeam)                   |    21 |     3 | low      |
| D83  | In click raise mode, keyboard focus can land on a counter completely covered by another window                                                      | src/react/stories/Desktop.stories.tsx:512 (RaiseDesktop)                  |    21 |     1 | medium   |
| D84  | A held custom seam can start resizing a different pair of panes                                                                                     | src/react/stories/CustomSeam.stories.tsx:173 (GripSeam)                   |    22 |     1 | medium   |
| D85  | The custom grip stays armed after another grip moves the pane off the endpoint                                                                      | src/react/stories/CustomSeam.stories.tsx:123 (GripSeam)                   |    22 |     1 | medium   |
| D86  | A small pointer correction clears all the overshoot accumulated on the custom seam                                                                  | src/react/stories/CustomSeam.stories.tsx:189 (GripSeam)                   |    23 |     1 | medium   |
| D87  | Wheel zoom changes the fitted desktop while a pane reorder is being held                                                                            | src/react/stories/Desktop.stories.tsx:659 (FitDesktop)                    |    23 |     2 | medium   |
| D88  | Pressing Escape during a custom seam drag leaves the seam at its dragged position instead of restoring the position it had before the drag          | src/react/stories/CustomSeam.stories.tsx:341 (BuryWithUseGesture)         |    25 |     1 | low      |
| D89  | The pane body starts a drag although the story advertises dragging as header-only                                                                   | src/react/stories/DeclarativeDrop.stories.tsx:82 (PaneBody)               |    26 |     1 | low      |
| D90  | Canceling one custom seam drag overwrites the resize made by a second, concurrent drag                                                              | src/react/stories/CustomSeam.stories.tsx:234 (GripSeam)                   |    27 |     5 | medium   |
| D91  | The custom seam never emits the resize completion event                                                                                             | src/react/stories/CustomSeam.stories.tsx:163 (GripSeam)                   |    27 |     3 | low      |
| D92  | Tabbing back to a counter covered by another window can leave it covered                                                                            | src/react/stories/Desktop.stories.tsx:511 (RaiseDesktop)                  |    27 |     3 | medium   |
| D93  | Interrupted affordance presses leave stale entries in the pan frame's pointer map                                                                   | src/react/stories/Desktop.stories.tsx:663 (FitFrame)                      |    27 |     1 | low      |
| D94  | A custom seam drag keeps a screen-space offset after horizontal scrolling, so the seam no longer tracks the pointer                                 | src/react/stories/CustomSeam.stories.tsx:228 (GripSeam)                   |    28 |     1 | low      |
| D95  | Canceling the custom gesture during teardown leaves its resize applied                                                                              | src/react/stories/CustomSeam.stories.tsx:163 (GripSeam)                   |    29 |     1 | low      |
| D96  | The custom grip under-resizes and arms late in a scaled host                                                                                        | src/react/stories/CustomSeam.stories.tsx:228 (GripSeam)                   |    29 |     1 | low      |
| D97  | The sliver rule changes when the same shelf is scaled                                                                                               | src/react/stories/DeclarativeDrop.stories.tsx:75 (noStackOnSlivers)       |    29 |     1 | low      |
| D98  | Clip mode ends a title-bar drag before the user releases it                                                                                         | src/react/stories/Desktop.stories.tsx:235 (BEHAVIOR_STRATEGIES.layout)    |    29 |     2 | medium   |
| D99  | Keyboard navigation identifies books by position instead of their displayed titles                                                                  | src/react/stories/DeclarativeContainer.stories.tsx:80 (SiblingOrder)      |    30 |     1 | low      |
| D100 | Minimizing a window into a full clipped icon shelf hides its restore button                                                                         | src/react/stories/Desktop.stories.tsx:249 (behaviorConfig)                |    30 |     1 | low      |
