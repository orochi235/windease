# layout.desktop: saturation

Repeated blind reviews of the area `layout.desktop` (8 files, 952 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.23. `skulkr scour report layout.desktop` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |   9 |       10 |  10 |   0 |          – |      – |        – | $0.61 |    $0.06 |     3.0 |
|   2 | codex  |        9 |   2 |       12 |   5 |   7 |       12.9 |    0.9 |     6.9% | $0.47 |    $0.09 |     1.9 |
|   3 | codex  |        7 |   1 |       13 |   5 |   3 |       15.8 |    2.8 |    12.0% | $0.47 |    $0.12 |     2.3 |
|   4 | codex  |        9 |   7 |       21 |  12 |   4 |       34.5 |   13.5 |    28.1% | $0.50 |    $0.10 |     3.0 |
|   5 | codex  |        9 |   3 |       24 |  10 |   8 |       29.0 |    5.0 |    16.2% | $0.43 |    $0.10 |     2.2 |
|   6 | codex  |        8 |   3 |       27 |  11 |   7 |       34.2 |    7.2 |    16.9% | $0.44 |    $0.11 |     2.3 |
|   7 | codex  |       10 |   8 |       35 |  18 |   8 |       52.4 |   17.4 |    25.3% | $0.54 |    $0.10 |     3.5 |
|   8 | codex  |       10 |   3 |       39 |  17 |  13 |       48.7 |    9.7 |    19.4% | $0.49 |    $0.10 |     3.1 |
|   9 | codex  |        5 |   3 |       43 |  21 |  13 |       58.1 |   15.1 |    23.6% | $0.66 |    $0.11 |     3.4 |
|  10 | codex  |        8 |   3 |       46 |  20 |  17 |       56.6 |   10.6 |    19.8% | $0.59 |    $0.11 |     3.6 |
|  11 | codex  |        8 |   3 |       49 |  21 |  17 |       60.8 |   11.8 |    19.4% | $0.64 |    $0.12 |     3.8 |
|  12 | codex  |        8 |   5 |       54 |  24 |  18 |       68.7 |   14.7 |    20.7% | $0.61 |    $0.12 |     3.3 |
|  13 | codex  |        7 |   3 |       57 |  26 |  18 |       74.3 |   17.3 |    21.6% | $0.52 |    $0.12 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       13 |       28.1 |   15.1 |    53.8% |       – |
| all sources | Chao2     |        17 |       70 |       13.0 |   19.3 |    19.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                           | where                                                                                                  | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | East and south resizing can move the opposite edge of a clamped window                                                           | src/layout/desktop.ts:504 (resizeWindow)                                                               |     1 |     1 | medium   |
| D2  | A zero minimum lets edge resizing make the window unplaced                                                                       | src/layout/desktop.ts:203 (edgeRange)                                                                  |     – |     0 | medium   |
| D3  | Desktop drops the live pointer before laying out its icon layer                                                                  | src/layout/desktop.ts:560 (compose)                                                                    |     – |     0 | medium   |
| D4  | Mirroring the icon layer leaves sticky icons attached to the wrong edge                                                          | src/layout/desktop.ts:322 (flipResult)                                                                 |     – |     0 | medium   |
| D5  | Inner icon depth can put an icon above a desktop window                                                                          | src/layout/desktop.ts:578 (compose)                                                                    |     – |     0 | medium   |
| D6  | Iconifying a window drops its hide lock from strip seam policy                                                                   | src/layout/desktop.ts:371 (layers)                                                                     |     – |     0 | low      |
| D7  | The icon layer writes its page assignment to arriving desktop windows                                                            | src/layout/desktop.ts:529 (desktopStrategy)                                                            |     – |     0 | low      |
| D8  | A full icon layer can reject an unrelated desktop window drop                                                                    | src/layout/desktop.ts:529 (desktopStrategy)                                                            |     8 |     1 | medium   |
| D9  | Resizing a minimized icon can resize the underlying window instead                                                               | src/layout/desktop.ts:371 (layers)                                                                     |     9 |     1 | medium   |
| D10 | Resizing a grid track in the nested icon config writes to the wrong config bag                                                   | src/layout/desktop.ts:683 (desktopStrategy.dispatchAffordance)                                         |     – |     0 | medium   |
| D11 | A regular window can reserve a phantom icon cell during a drop preview                                                           | src/layout/desktop.ts:572 (desktopStrategy compose)                                                    |     – |     0 | medium   |
| D12 | Minimizing can remove the only restore control                                                                                   | src/layout/desktop.ts:586 (desktopStrategy compose)                                                    |     – |     0 | medium   |
| D13 | Move-locked windows advertise left and top resize ranges that cannot be used                                                     | src/layout/desktop.ts:263 (resizeAffordances)                                                          |     – |     0 | low      |
| D14 | The outer desktop intercepts affordance controls that belong to a nested inner desktop                                           | src/layout/desktop.ts:144 (isOwnAffordance)                                                            |     – |     0 | low      |
| D15 | Mirroring a strip seam can arm the wrong pane for destruction                                                                    | src/layout/desktop.ts:305 (flipAffordance)                                                             |     – |     0 | high     |
| D16 | An icon strip can hide an icon without drawing its reveal handle                                                                 | src/layout/desktop.ts:560 (compose)                                                                    |     – |     0 | medium   |
| D17 | A flat icon overflow option works but is diagnosed as invalid                                                                    | src/layout/desktop.ts:657 (desktopStrategy)                                                            |     4 |     2 | low      |
| D18 | A minimized window with no icon slot changes where other windows resize and restore                                              | src/layout/desktop/dispatch.ts:41 (resizeWindow), src/layout/desktop/dispatch.ts:100 (dispatchDesktop) |     1 |     3 | medium   |
| D19 | Shrinking a wrapped cascade window can move it to a different slot                                                               | src/layout/desktop/dispatch.ts:77 (resizeWindow)                                                       |     1 |     3 | medium   |
| D20 | Icons arriving through ContainerHost never reach the wrapped strategy's landing hook                                             | src/layout/desktop/strategy.ts:129 (desktopStrategy.land)                                              |     1 |     1 | medium   |
| D21 | A minimized window keeps its old grid span, which blocks valid cell drops on the icon layer                                      | src/layout/desktop/strategy.ts:145 (desktopStrategy.cellAt)                                            |     1 |     2 | medium   |
| D22 | Mirroring drops a stepped seam's pointer grab offset                                                                             | src/layout/desktop/mirror.ts:101 (flipEvent)                                                           |     1 |     3 | medium   |
| D23 | Mirrored gestures leave the layout pointer in unmirrored desktop coordinates                                                     | src/layout/desktop/mirror.ts:108 (flipEvent)                                                           |     1 |     3 | medium   |
| D24 | Mirroring a stack moves its body but leaves its tab coordinates unmirrored                                                       | src/layout/desktop/mirror.ts:82 (flipResult)                                                           |     1 |     3 | medium   |
| D25 | A west-edge resize can move the east edge of an oversized clamped window                                                         | src/layout/desktop/resize.ts:42 (edgeRange)                                                            |     1 |     2 | medium   |
| D26 | Under the default strip, a minimized window becomes a zero-width icon and disappears                                             | src/layout/desktop/place.ts:59 (layers), src/layout/desktop/layout.ts:93 (composeDesktop)              |     1 |     1 | medium   |
| D27 | Resizing a window that has lock.move can still move the window                                                                   | src/layout/desktop/dispatch.ts:80 (resizeWindow)                                                       |     2 |    10 | medium   |
| D28 | A cell drop on the minimized-icon layer shows the target cell in the preview but loses it once the drop commits                  | src/layout/desktop/place.ts:66 (layers)                                                                |     2 |     2 | medium   |
| D29 | Resizing from the north edge moves the opposite (south) edge when the title band clamps the window                               | src/layout/desktop/resize.ts:62 (edgeRange)                                                            |     3 |     1 | medium   |
| D30 | Mirrored icon seams lose the pointer's grab offset                                                                               | src/layout/desktop.ts:375 (flipEvent)                                                                  |     – |     0 | medium   |
| D31 | Mirrored icon strategies get different layout pointer coordinates during dispatch                                                | src/layout/desktop.ts:375 (flipEvent)                                                                  |     – |     0 | medium   |
| D32 | Mirroring a stack icon layer leaves its advertised tab rectangles unmirrored                                                     | src/layout/desktop.ts:354 (flipResult)                                                                 |     – |     0 | medium   |
| D33 | An iconified window left in shade fallback loses its configured zoom control                                                     | src/layout/desktop.ts:702 (compose)                                                                    |     – |     0 | medium   |
| D34 | Dragging a projected icon changes where the restored window opens                                                                | src/layout/desktop.ts:647 (compose)                                                                    |     – |     0 | medium   |
| D35 | A resize can overwrite a move-locked window's saved position                                                                     | src/layout/desktop.ts:548 (resizeWindow)                                                               |     – |     0 | medium   |
| D36 | Depth toggle skips minimized windows that are visibly shaded                                                                     | src/layout/desktop/dispatch.ts:105 (dispatchDesktop)                                                   |     4 |     3 | medium   |
| D37 | A narrow window can lose its only enabled resize handle                                                                          | src/layout/desktop/resize.ts:86 (edgeRect)                                                             |     4 |     3 | medium   |
| D38 | Corner-only resize policies leave keyboard users unable to resize                                                                | src/layout/desktop/resize.ts:138 (resizeAffordances)                                                   |     4 |     2 | medium   |
| D39 | Mirrored diagonal resize handles show the cursor for the opposite diagonal                                                       | src/layout/desktop/mirror.ts:50 (flipAffordance)                                                       |     4 |     2 | low      |
| D40 | Icon previews forward the desktop's item index into the filtered icon item list                                                  | src/layout/desktop/layout.ts:57 (desktopGeometry)                                                      |     4 |     1 | low      |
| D41 | The public DesktopConfig type rejects the documented nested icon options                                                         | src/layout/desktop/config.ts:20 (DesktopConfig)                                                        |     4 |     3 | low      |
| D42 | Dragging on one axis overwrites the saved coordinate on the other axis                                                           | src/layout/desktop/dispatch.ts:164 (dispatchDesktop)                                                   |     4 |     2 | medium   |
| D43 | A scoped depth button raises its window before deciding which way to toggle, so the toggle direction is decided wrongly          | src/layout/desktop/layout.ts:107 (composeDesktop)                                                      |     5 |     2 | medium   |
| D44 | A window with no rendered rectangle can block a depth toggle on a visible window                                                 | src/layout/desktop/dispatch.ts:118 (dispatchDesktop)                                                   |     5 |     1 | medium   |
| D45 | The depth control treats a window's move lock as if it were a stacking lock                                                      | src/layout/desktop/dispatch.ts:114 (dispatchDesktop)                                                   |     5 |     2 | medium   |
| D46 | A single shaded-fallback window makes desktop layout quadratic in the number of open windows                                     | src/layout/desktop/layout.ts:76 (desktopGeometry)                                                      |     6 |     1 | low      |
| D47 | The front window cannot be sent behind a pinned peer even when a free slot exists                                                | src/layout/desktop/dispatch.ts:122 (dispatchDesktop)                                                   |     6 |     3 | medium   |
| D48 | Resizing on one axis erases the window's saved position on the other axis                                                        | src/layout/desktop/dispatch.ts:76 (resizeWindow)                                                       |     6 |     1 | medium   |
| D49 | A grid-backed desktop rejects the drop preview of an ordinary window that it would accept on drop                                | src/layout/desktop/layout.ts:58 (desktopGeometry)                                                      |     7 |     2 | medium   |
| D50 | A depth toggle moves windows with implicit positions on both axes                                                                | src/layout/desktop/dispatch.ts:123 (dispatchDesktop)                                                   |     7 |     2 | medium   |
| D51 | Invisible resize corners still cover the title controls of resize-locked windows                                                 | src/layout/desktop/layout.ts:144 (composeDesktop)                                                      |     7 |     2 | medium   |
| D52 | Mirroring a legacy join affordance leaves its victim on the wrong end                                                            | src/layout/desktop/mirror.ts:67 (flipAffordance)                                                       |     7 |     1 | medium   |
| D53 | Turning on clipping for desktop overflow changes how the nested icon grid sizes icons                                            | src/layout/desktop/layout.ts:54 (desktopGeometry)                                                      |     7 |     2 | medium   |
| D54 | The desktop's resize edge list turns on resize handles in the nested icon grid                                                   | src/layout/desktop/layout.ts:54 (desktopGeometry)                                                      |     7 |     2 | medium   |
| D55 | Typed DesktopConfig literals reject the documented raise option                                                                  | src/layout/desktop/config.ts:20 (DesktopConfig)                                                        |     7 |     2 | low      |
| D56 | The depth values the desktop emits differ from the ranks promised to custom renderers                                            | src/layout/desktop/layout.ts:130 (composeDesktop)                                                      |     7 |     1 | low      |
| D57 | Toggling a window's depth clears its saved icon cell                                                                             | src/layout/desktop/dispatch.ts:123 (dispatchDesktop)                                                   |     8 |     1 | medium   |
| D58 | The desktop strategy's API comment wrongly says the strategy cannot drag windows                                                 | src/layout/desktop/strategy.ts:39 (desktopStrategy)                                                    |     8 |     1 | low      |
| D59 | A full icon layer is traced as a missing icon layer, which misleads diagnosis                                                    | src/layout/desktop/place.ts:103 (placeWindows)                                                         |     8 |     1 | low      |
| D60 | A title control can sit over the whole of a configured resize edge, so that edge cannot be grabbed                               | src/layout/desktop/layout.ts:166 (composeDesktop)                                                      |     9 |     2 | medium   |
| D61 | A depth click can turn a shaded minimized window into an icon                                                                    | src/layout/desktop/dispatch.ts:156 (dispatchDesktop)                                                   |     9 |     3 | medium   |
| D62 | A synchronous placement listener can leave a depth operation half applied                                                        | src/layout/desktop/dispatch.ts:165 (dispatchDesktop)                                                   |     9 |     3 | medium   |
| D63 | Dragging one window in a cascade also moves other windows that have a move lock                                                  | src/layout/desktop/dispatch.ts:227 (dispatchDesktop)                                                   |    10 |     3 | medium   |
| D64 | Desktop affordance dispatch decides which icons fit without the hidden slots that layout counts, so controls and layout disagree | src/layout/desktop/strategy.ts:123 (desktopStrategy.dispatchAffordance)                                |    10 |     1 | low      |
| D65 | Projecting a minimized window to an icon drops the supported placement alias key                                                 | src/layout/desktop/place.ts:67 (layers)                                                                |    10 |     2 | low      |
| D66 | A focus or click raise changes the position of move-locked windows in a cascade                                                  | src/layout/desktop/place.ts:103 (placeWindows)                                                         |    11 |     1 | medium   |
| D67 | Desktop drag and resize lose pointer deltas while placement publication is throttled                                             | src/layout/desktop/dispatch.ts:201 (dispatchDesktop, resizeWindow)                                     |    11 |     1 | medium   |
| D68 | Mirroring a horizontal drag reveal affordance can flip the wrong axis                                                            | src/layout/desktop/mirror.ts:65 (flipAffordance)                                                       |    11 |     1 | low      |
| D69 | Zooming a cascaded window shifts the positions of move-locked peer windows                                                       | src/layout/desktop/dispatch.ts:219 (dispatchDesktop)                                                   |    12 |     2 | medium   |
| D70 | A wrapped cascade resize moves the move-locked neighbors of the resized window                                                   | src/layout/desktop/dispatch.ts:73 (withCascadeHolds)                                                   |    12 |     1 | medium   |
| D71 | A controlled drag that is rejected still changes other windows' positions                                                        | src/layout/desktop/dispatch.ts:81 (withCascadeHolds)                                                   |    12 |     1 | medium   |
| D72 | Title bands of move-locked windows still offer a keyboard and pointer move control                                               | src/layout/desktop/layout.ts:149 (composeDesktop)                                                      |    12 |     1 | low      |
| D73 | A stale title band still moves a window after its drag override has disabled movement                                            | src/layout/desktop/dispatch.ts:234 (dispatchDesktop)                                                   |    12 |     1 | low      |
| D74 | Toggling a window's depth can swap the cells of two desktop icons                                                                | src/layout/desktop/dispatch.ts:188 (dispatchDesktop)                                                   |    13 |     1 | medium   |
| D75 | Repeated depth clicks while placement publication is throttled reuse the stale stacking direction                                | src/layout/desktop/strategy.ts:123 (desktopStrategy.dispatchAffordance)                                |    13 |     1 | medium   |
| D76 | Resize hit areas can cover the whole title drag band, leaving no place to grab the window to move it                             | src/layout/desktop/layout.ts:148 (composeDesktop)                                                      |    13 |     1 | low      |
