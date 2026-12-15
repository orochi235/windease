# stories.custom-desktop: saturation

Repeated blind reviews of the area `stories.custom-desktop` (5 files, 1611 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: D37 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report stories.custom-desktop` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        11 |       52 |       11.0 |   18.7 |    21.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | The custom seam accepts motion from a second pointer                                                                                                | src/react/stories/CustomSeam.stories.tsx:136 (GripSeam.onPointerMove)     |     1 |     3 | medium   |
| D2  | The imperative metadata button throws after its target is removed                                                                                   | src/react/stories/DeclarativePlayground.stories.tsx:121 (MixedProvenance) |     1 |     3 | medium   |
| D3  | Inactive tabs cannot be selected from the keyboard                                                                                                  | src/react/stories/DeclarativeDrop.stories.tsx:95 (Tabs)                   |     1 |     3 | medium   |
| D4  | An unfinished keyboard resize blocks the next pointer drag                                                                                          | src/react/stories/CustomSeam.stories.tsx:123 (GripSeam.onPointerDown)     |     1 |     2 | medium   |
| D5  | A card returning to the board can land in Later despite the stated Now rule                                                                         | src/react/stories/CustomStrategy.stories.tsx:58 (lanesStrategy.land)      |     1 |     3 | medium   |
| D6  | A second drop can create a nested group whose panes disappear                                                                                       | src/react/stories/DeclarativeDrop.stories.tsx:182 (Shelf.renderNested)    |     1 |     3 | high     |
| D7  | Stack bodies start one tab band too low                                                                                                             | src/react/stories/DeclarativeDrop.stories.tsx:179 (Shelf.renderNested)    |     1 |     1 | medium   |
| D8  | The custom resolver inserts beside the wrong tab when other tabs are withheld                                                                       | src/react/stories/DeclarativeDrop.stories.tsx:63 (noStackOnSlivers)       |     1 |     2 | medium   |
| D9  | The drop story describes a preset Panel example while mounting store-owned panes                                                                    | src/react/stories/DeclarativeDrop.stories.tsx:244 (DropIntent)            |     1 |     2 | low      |
| D10 | Panning and zooming the desktop also trigger browser wheel actions                                                                                  | src/react/stories/Desktop.stories.tsx:586 (FitDesktop.onWheel)            |     1 |     3 | medium   |
| D11 | Desktop pan treats line and page wheel deltas as pixels                                                                                             | src/react/stories/Desktop.stories.tsx:591 (FitDesktop.onWheel)            |     1 |     2 | medium   |
| D12 | The custom seam starts resizing on a secondary mouse press                                                                                          | src/react/stories/CustomSeam.stories.tsx:122 (GripSeam.onPointerDown)     |     1 |     2 | medium   |
| D13 | Turning minimization off can leave a window that is already minimized with no way to restore it                                                     | src/react/stories/Desktop.stories.tsx:228 (behaviorConfig)                |     2 |     2 | medium   |
| D14 | Switching minimize modes resets the whole desktop instead of only changing how windows are minimized                                                | src/react/stories/Desktop.stories.tsx:54 (useDesktopStore)                |     2 |     1 | medium   |
| D15 | Zoom anchored at the pointer measures from the outer edge of the frame border, so the anchor point drifts                                           | src/react/stories/Desktop.stories.tsx:590 (FitDesktop.onWheel)            |     2 |     1 | low      |
| D16 | The custom seam announces the wrong separator orientation                                                                                           | src/react/stories/CustomSeam.stories.tsx:171 (GripSeam)                   |     3 |     1 | low      |
| D17 | The promoted Panel snaps back to declared order after a keyboard reorder                                                                            | src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)     |     3 |     1 | medium   |
| D18 | A keyboard move between columns can make the moved pane disappear                                                                                   | src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)     |     3 |     1 | medium   |
| D19 | Dropping a fitted pane onto the desktop makes its content disappear                                                                                 | src/react/stories/Desktop.stories.tsx:610 (FitDesktop)                    |     3 |     1 | medium   |
| D20 | Pressing Enter while the pointer is still down can destroy the armed pane                                                                           | src/react/stories/CustomSeam.stories.tsx:152 (GripSeam)                   |     4 |     3 | medium   |
| D21 | Escape cancels the seam gesture but does not release pointer capture                                                                                | src/react/stories/CustomSeam.stories.tsx:100 (GripSeam)                   |     4 |     2 | low      |
| D22 | Reordering on the board can put a card ahead of the card it was dropped below                                                                       | src/react/stories/CustomStrategy.stories.tsx:80 (makeStore)               |     4 |     1 | medium   |
| D23 | Stack tabs are not linked to any tab panel                                                                                                          | src/react/stories/DeclarativeDrop.stories.tsx:114 (Tabs)                  |     4 |     3 | low      |
| D24 | Mixed-provenance panels can be dragged but snap back to their declared order                                                                        | src/react/stories/DeclarativePlayground.stories.tsx:67 (MixedProvenance)  |     4 |     3 | medium   |
| D25 | The imperative ordering example ignores imp-2's order without any warning                                                                           | src/react/stories/DeclarativePlayground.stories.tsx:52 (MixedProvenance)  |     4 |     1 | low      |
| D26 | Keyboard navigation announces positional names rather than the pane names shown on screen                                                           | src/react/stories/DeclarativePlayground.stories.tsx:207 (KeyboardNav)     |     4 |     2 | low      |
| D27 | Minimizing a window to an icon loses keyboard focus                                                                                                 | src/react/stories/Desktop.stories.tsx:121 (DesktopZone)                   |     4 |     2 | medium   |
| D28 | The pan story advertises pinch zoom on touchscreens but only handles wheel events                                                                   | src/react/stories/Desktop.stories.tsx:592 (FitDesktop)                    |     4 |     2 | low      |
| D29 | The seam of the Terminal, which is locked against destroy, can still be armed                                                                       | src/react/stories/CustomSeam.stories.tsx:241 (BuryWithUseGesture)         |     5 |     1 | low      |
| D30 | Reordering a board card can leave it at a row in the other lane                                                                                     | src/react/stories/CustomStrategy.stories.tsx:179 (PlacementKeys)          |     5 |     2 | medium   |
| D31 | Changing the Raise Policy control does not change the store, which keeps its original raise policy                                                  | src/react/stories/Desktop.stories.tsx:469 (RaiseDesktop)                  |     5 |     1 | medium   |
| D32 | After pointer capture is lost, the seam stays armed, so the pane can still be closed                                                                | src/react/stories/CustomSeam.stories.tsx:126 (GripSeam)                   |     6 |     1 | medium   |
| D33 | The custom seam stylesheet leaks into the board story and changes the width of both board frames                                                    | src/react/stories/CustomStrategy.stories.tsx:169 (PlacementKeys)          |     6 |     1 | medium   |
| D34 | Clicking a desktop disk reorders the shelf                                                                                                          | src/react/stories/Desktop.stories.tsx:264 (useBehaviorStore)              |     6 |     1 | low      |
| D35 | Changing the raise policy rebuilds the store and resets the window counters                                                                         | src/react/stories/Desktop.stories.tsx:457 (RaiseDesktop)                  |     6 |     1 | low      |
| D36 | A single pointer move can pass the close threshold without arming the seam                                                                          | src/react/stories/CustomSeam.stories.tsx:113 (GripSeam.move)              |     7 |     5 | medium   |
| D37 | The board previews a returning Later card in the wrong lane                                                                                         | src/react/stories/CustomStrategy.stories.tsx:43 (lanesStrategy.layout)    |     7 |     5 | medium   |
| D38 | The custom shelf resolver picks the wrong seam after a reorder                                                                                      | src/react/stories/DeclarativeDrop.stories.tsx:71 (noStackOnSlivers)       |     7 |     2 | medium   |
| D39 | The custom separators announce internal IDs instead of the panes they resize                                                                        | src/react/stories/CustomSeam.stories.tsx:182 (GripSeam)                   |     7 |     1 | low      |
| D40 | Raising a shaded window moves its focused toggle out of focus                                                                                       | src/react/stories/Desktop.stories.tsx:102 (RaiseOnFocus)                  |     7 |     1 | medium   |
| D41 | Part of the drawn minimize box hits the resize or drag affordance instead of minimize                                                               | src/react/stories/Desktop.stories.tsx:345 (behaviorChrome)                |     7 |     3 | medium   |
| D42 | The desktop tells users to scroll to win-3 though clipping disables that route                                                                      | src/react/stories/Desktop.stories.tsx:395 (BehaviorZone)                  |     7 |     1 | low      |
| D43 | Once armed, the custom seam stays armed when the drag is reversed back above its floor, so releasing still closes the pane                          | src/react/stories/CustomSeam.stories.tsx:109 (GripSeam)                   |     8 |     2 | medium   |
| D44 | Resizing a stack can clip its tab strip so that tabs end up out of pointer reach                                                                    | src/react/stories/DeclarativeDrop.stories.tsx:99 (Tabs)                   |     8 |     3 | medium   |
| D45 | Restoring a window from its icon does not raise it, so its controls can stay hidden behind another window                                           | src/react/stories/Desktop.stories.tsx:137 (DesktopWindow)                 |     8 |     3 | medium   |
| D46 | Raising a window added to the desktop moves the other windows                                                                                       | src/react/stories/Desktop.stories.tsx:363 (BehaviorZone)                  |     9 |     2 | medium   |
| D47 | A fitted desktop window can be dragged to where it can no longer be reached                                                                         | src/react/stories/Desktop.stories.tsx:546 (useFitStore)                   |     9 |     1 | medium   |
| D48 | Clicking a window's title bar in the Behavior story does not raise the window                                                                       | src/react/stories/Desktop.stories.tsx:387 (BehaviorZone)                  |     9 |     1 | medium   |
| D49 | Keyboard focus moves past the selected tab's panel because the panel is not a focus stop                                                            | src/react/stories/DeclarativeDrop.stories.tsx:141 (Tabs)                  |    10 |     1 | low      |
| D50 | The metadata button for the JSX-owned panel changes the store, but the panel keeps showing the old value until another action makes it render again | src/react/stories/DeclarativePlayground.stories.tsx:142 (MixedProvenance) |    10 |     1 | low      |
| D51 | After the raise policy is switched, a window that is already selected does not raise when it is focused again                                       | src/react/stories/Desktop.stories.tsx:489 (RaiseDesktop)                  |    11 |     1 | medium   |
| D52 | The custom seam ignores pointer movement that arrives with the pointer release, so the final position of the drag is lost                           | src/react/stories/CustomSeam.stories.tsx:133 (GripSeam)                   |    11 |     1 | low      |
