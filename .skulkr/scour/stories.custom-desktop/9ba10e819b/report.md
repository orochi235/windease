# stories.custom-desktop: saturation

Repeated blind reviews of the area `stories.custom-desktop` (5 files, 1611 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (10.2%). The next defect should cost about $0.36. `skulkr scour report stories.custom-desktop` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.30 |    $0.02 |     1.9 |
|   2 | codex  |       13 |   3 |       15 |   5 |  10 |       15.6 |    0.6 |     4.0% | $0.52 |    $0.05 |     2.5 |
|   3 | codex  |       12 |   4 |       19 |   7 |   6 |       21.7 |    2.7 |    10.2% | $0.55 |    $0.07 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       19 |       21.7 |    2.7 |    10.2% |       – |
| all sources | Chao2     |         3 |       19 |        3.0 |    2.7 |    10.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                    | where                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | The custom seam accepts motion from a second pointer                                                      | src/react/stories/CustomSeam.stories.tsx:136 (GripSeam.onPointerMove)     |     1 |     3 | medium   |
| D2  | The imperative metadata button throws after its target is removed                                         | src/react/stories/DeclarativePlayground.stories.tsx:121 (MixedProvenance) |     1 |     3 | medium   |
| D3  | Inactive tabs cannot be selected from the keyboard                                                        | src/react/stories/DeclarativeDrop.stories.tsx:95 (Tabs)                   |     1 |     3 | medium   |
| D4  | An unfinished keyboard resize blocks the next pointer drag                                                | src/react/stories/CustomSeam.stories.tsx:123 (GripSeam.onPointerDown)     |     1 |     2 | medium   |
| D5  | A card returning to the board can land in Later despite the stated Now rule                               | src/react/stories/CustomStrategy.stories.tsx:58 (lanesStrategy.land)      |     1 |     3 | medium   |
| D6  | A second drop can create a nested group whose panes disappear                                             | src/react/stories/DeclarativeDrop.stories.tsx:182 (Shelf.renderNested)    |     1 |     3 | high     |
| D7  | Stack bodies start one tab band too low                                                                   | src/react/stories/DeclarativeDrop.stories.tsx:179 (Shelf.renderNested)    |     1 |     1 | medium   |
| D8  | The custom resolver inserts beside the wrong tab when other tabs are withheld                             | src/react/stories/DeclarativeDrop.stories.tsx:63 (noStackOnSlivers)       |     1 |     2 | medium   |
| D9  | The drop story describes a preset Panel example while mounting store-owned panes                          | src/react/stories/DeclarativeDrop.stories.tsx:244 (DropIntent)            |     1 |     2 | low      |
| D10 | Panning and zooming the desktop also trigger browser wheel actions                                        | src/react/stories/Desktop.stories.tsx:586 (FitDesktop.onWheel)            |     1 |     3 | medium   |
| D11 | Desktop pan treats line and page wheel deltas as pixels                                                   | src/react/stories/Desktop.stories.tsx:591 (FitDesktop.onWheel)            |     1 |     2 | medium   |
| D12 | The custom seam starts resizing on a secondary mouse press                                                | src/react/stories/CustomSeam.stories.tsx:122 (GripSeam.onPointerDown)     |     1 |     2 | medium   |
| D13 | Turning minimization off can leave a window that is already minimized with no way to restore it           | src/react/stories/Desktop.stories.tsx:228 (behaviorConfig)                |     2 |     2 | medium   |
| D14 | Switching minimize modes resets the whole desktop instead of only changing how windows are minimized      | src/react/stories/Desktop.stories.tsx:54 (useDesktopStore)                |     2 |     1 | medium   |
| D15 | Zoom anchored at the pointer measures from the outer edge of the frame border, so the anchor point drifts | src/react/stories/Desktop.stories.tsx:590 (FitDesktop.onWheel)            |     2 |     1 | low      |
| D16 | The custom seam announces the wrong separator orientation                                                 | src/react/stories/CustomSeam.stories.tsx:171 (GripSeam)                   |     3 |     1 | low      |
| D17 | The promoted Panel snaps back to declared order after a keyboard reorder                                  | src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)     |     3 |     1 | medium   |
| D18 | A keyboard move between columns can make the moved pane disappear                                         | src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)     |     3 |     1 | medium   |
| D19 | Dropping a fitted pane onto the desktop makes its content disappear                                       | src/react/stories/Desktop.stories.tsx:610 (FitDesktop)                    |     3 |     1 | medium   |
