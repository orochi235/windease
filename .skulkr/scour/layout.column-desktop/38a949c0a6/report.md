# layout.column-desktop: saturation

Repeated blind reviews of the area `layout.column-desktop` (6 files, 1642 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D73 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report layout.column-desktop` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       16 |  16 |       16 |  16 |   0 |          – |      – |        – | $0.34 |    $0.02 |     2.3 |
|   2 | codex  |       15 |   6 |       22 |  13 |   9 |       26.7 |    4.7 |    17.6% | $0.54 |    $0.04 |     2.9 |
|   3 | codex  |       10 |   1 |       23 |  12 |   4 |       35.0 |   12.0 |    22.0% | $0.44 |    $0.06 |     2.1 |
|   4 | codex  |       16 |   4 |       27 |  11 |   8 |       32.7 |    5.7 |    13.0% | $0.50 |    $0.07 |     2.5 |
|   5 | codex  |        9 |   8 |       35 |  19 |   8 |       53.0 |   18.1 |    23.8% | $0.52 |    $0.07 |     2.6 |
|   6 | codex  |        6 |   3 |       38 |  20 |  10 |       54.7 |   16.7 |    23.1% | $0.43 |    $0.07 |     1.7 |
|   7 | codex  |        5 |   3 |       41 |  23 |   8 |       69.3 |   28.3 |    26.8% | $0.44 |    $0.08 |     1.6 |
|   8 | codex  |        4 |   2 |       43 |  24 |   9 |       71.0 |   28.0 |    26.8% | $0.46 |    $0.09 |     1.9 |
|   9 | codex  |        4 |   1 |       44 |  22 |  12 |       61.9 |   17.9 |    22.8% | $0.40 |    $0.09 |     1.7 |
|  10 | codex  |        6 |   2 |       46 |  23 |  12 |       65.8 |   19.8 |    22.6% | $0.46 |    $0.10 |     1.8 |
|  11 | codex  |        4 |   3 |       49 |  26 |  12 |       74.6 |   25.6 |    25.3% | $0.35 |    $0.10 |     1.9 |
|  12 | codex  |        7 |   2 |       51 |  26 |  14 |       73.1 |   22.1 |    23.7% | $0.44 |    $0.10 |     2.1 |
|  13 | codex  |        5 |   4 |       55 |  30 |  14 |       84.7 |   29.7 |    26.8% | $0.49 |    $0.11 |     2.7 |
|  14 | codex  |        5 |   3 |       58 |  33 |  14 |       94.1 |   36.1 |    28.4% | $0.45 |    $0.11 |     2.3 |
|  15 | codex  |        4 |   1 |       59 |  32 |  16 |       88.9 |   29.9 |    26.7% | $0.37 |    $0.11 |     1.9 |
|  16 | codex  |        3 |   0 |       59 |  32 |  14 |       93.3 |   34.3 |    26.5% | $0.31 |    $0.12 |     1.3 |
|  17 | codex  |        5 |   2 |       61 |  34 |  14 |       99.9 |   38.9 |    27.4% | $0.39 |    $0.12 |     1.9 |
|  18 | codex  |        4 |   0 |       61 |  32 |  16 |       91.2 |   30.2 |    24.8% | $0.37 |    $0.13 |     1.7 |
|  19 | codex  |        5 |   2 |       63 |  34 |  16 |       97.2 |   34.2 |    25.8% | $0.40 |    $0.13 |     2.7 |
|  20 | codex  |        5 |   2 |       65 |  35 |  17 |       99.2 |   34.2 |    25.8% | $0.42 |    $0.13 |     2.9 |
|  21 | codex  |        3 |   1 |       66 |  35 |  17 |      100.3 |   34.3 |    25.3% | $0.48 |    $0.14 |     2.8 |
|  22 | codex  |        5 |   0 |       66 |  34 |  18 |       96.7 |   30.7 |    24.0% | $0.41 |    $0.14 |     2.3 |
|  23 | codex  |        3 |   2 |       68 |  36 |  18 |      102.4 |   34.4 |    25.1% | $0.45 |    $0.14 |     2.9 |
|  24 | codex  |        3 |   1 |       69 |  36 |  19 |      101.7 |   32.7 |    24.6% | $0.38 |    $0.15 |     2.1 |
|  25 | codex  |        4 |   0 |       69 |  36 |  18 |      103.6 |   34.6 |    24.3% | $0.49 |    $0.16 |     3.5 |
|  26 | codex  |        4 |   2 |       71 |  38 |  18 |      109.6 |   38.6 |    25.3% | $0.41 |    $0.16 |     2.3 |
|  27 | codex  |        4 |   1 |       72 |  38 |  19 |      108.6 |   36.6 |    24.7% | $0.41 |    $0.16 |     2.6 |
|  28 | codex  |        9 |   8 |       80 |  46 |  19 |      133.7 |   53.7 |    28.4% | $0.56 |    $0.15 |     3.6 |
|  29 | codex  |        5 |   0 |       80 |  42 |  23 |      117.0 |   37.0 |    24.9% | $0.39 |    $0.16 |     3.2 |
|  30 | codex  |        6 |   1 |       81 |  42 |  21 |      121.6 |   40.6 |    24.2% | $0.44 |    $0.16 |     4.3 |
|  31 | codex  |        5 |   1 |       82 |  42 |  22 |      120.8 |   38.8 |    23.5% | $0.45 |    $0.16 |     4.0 |
|  32 | codex  |        4 |   1 |       83 |  43 |  22 |      123.7 |   40.7 |    23.5% | $0.50 |    $0.17 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       15.3 |    3.3 |    13.3% |       – |
| all sources | Chao2     |        32 |       83 |       32.0 |   40.7 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                 | where                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A narrow masonry viewport can make items in disjoint columns overlap                                                                                   | src/layout/column.ts:130 (lowestRun)                                                       |     1 |     3 | medium   |
| D2  | Config validation treats inherited JavaScript properties as declared keys                                                                              | src/layout/config-check.ts:162 (checkKeys)                                                 |     1 |     4 | low      |
| D3  | The config checker drops conflict rules when descending into inner config                                                                              | src/layout/config-check.ts:206 (checkKeys)                                                 |     1 |     4 | medium   |
| D4  | Tall explicit cells force the grid to allocate all preceding rows                                                                                      | src/layout/cell-packer.ts:58 (CellMask.write)                                              |     1 |    17 | medium   |
| D5  | A reservation inside a without probe corrupts occupancy bookkeeping                                                                                    | src/layout/cell-packer.ts:126 (CellPacker.without)                                         |     1 |     1 | low      |
| D6  | East and south resizing can move the opposite edge of a clamped window                                                                                 | src/layout/desktop.ts:504 (resizeWindow)                                                   |     1 |     5 | medium   |
| D7  | A zero minimum lets edge resizing make the window unplaced                                                                                             | src/layout/desktop.ts:203 (edgeRange)                                                      |     1 |     2 | medium   |
| D8  | A vertical-only drag can move a zoomed window horizontally                                                                                             | src/layout/desktop-controls.ts:255 (unzoomForDrag)                                         |     1 |     4 | medium   |
| D9  | Zoom restoration uses the moved pointer to compute the original grip                                                                                   | src/layout/desktop-controls.ts:255 (unzoomForDrag)                                         |     1 |     2 | medium   |
| D10 | A zero-sized viewport can make zoom strand a window with no controls                                                                                   | src/layout/desktop-controls.ts:210 (dispatchControl)                                       |     1 |     2 | medium   |
| D11 | Desktop drops the live pointer before laying out its icon layer                                                                                        | src/layout/desktop.ts:560 (compose)                                                        |     1 |     2 | medium   |
| D12 | Mirroring the icon layer leaves sticky icons attached to the wrong edge                                                                                | src/layout/desktop.ts:322 (flipResult)                                                     |     1 |     4 | medium   |
| D13 | Inner icon depth can put an icon above a desktop window                                                                                                | src/layout/desktop.ts:578 (compose)                                                        |     1 |     4 | medium   |
| D14 | Iconifying a window drops its hide lock from strip seam policy                                                                                         | src/layout/desktop.ts:371 (layers)                                                         |     1 |     1 | low      |
| D15 | The icon layer writes its page assignment to arriving desktop windows                                                                                  | src/layout/desktop.ts:529 (desktopStrategy)                                                |     1 |     1 | low      |
| D16 | A full icon layer can reject an unrelated desktop window drop                                                                                          | src/layout/desktop.ts:529 (desktopStrategy)                                                |     1 |     1 | medium   |
| D17 | Config diagnostics can throw while describing an invalid option                                                                                        | src/layout/config-check.ts:213 (checkKeys)                                                 |     2 |     2 | low      |
| D18 | Resizing a minimized icon can resize the underlying window instead                                                                                     | src/layout/desktop.ts:371 (layers)                                                         |     2 |     2 | medium   |
| D19 | Resizing a grid track in the nested icon config writes to the wrong config bag                                                                         | src/layout/desktop.ts:683 (desktopStrategy.dispatchAffordance)                             |     2 |     2 | medium   |
| D20 | A regular window can reserve a phantom icon cell during a drop preview                                                                                 | src/layout/desktop.ts:572 (desktopStrategy compose)                                        |     2 |     1 | medium   |
| D21 | Minimizing can remove the only restore control                                                                                                         | src/layout/desktop.ts:586 (desktopStrategy compose)                                        |     2 |     2 | medium   |
| D22 | Move-locked windows advertise left and top resize ranges that cannot be used                                                                           | src/layout/desktop.ts:263 (resizeAffordances)                                              |     2 |     1 | low      |
| D23 | The outer desktop intercepts affordance controls that belong to a nested inner desktop                                                                 | src/layout/desktop.ts:144 (isOwnAffordance)                                                |     3 |     1 | low      |
| D24 | A narrow masonry item makes each wide item's column search quadratic in the column count                                                               | src/layout/column.ts:122 (lowestRun)                                                       |     4 |     1 | medium   |
| D25 | Mirroring a strip seam can arm the wrong pane for destruction                                                                                          | src/layout/desktop.ts:305 (flipAffordance)                                                 |     4 |     1 | high     |
| D26 | An icon strip can hide an icon without drawing its reveal handle                                                                                       | src/layout/desktop.ts:560 (compose)                                                        |     4 |     1 | medium   |
| D27 | A flat icon overflow option works but is diagnosed as invalid                                                                                          | src/layout/desktop.ts:657 (desktopStrategy)                                                |     4 |     1 | low      |
| D28 | Column diagnostics report justification as ignored even though the layout still applies it                                                             | src/layout/column.ts:81 (columnStrategy)                                                   |     5 |     4 | low      |
| D29 | Config conflict checks miss declared keys whose names contain a period                                                                                 | src/layout/config-check.ts:141 (hasValidValue)                                             |     5 |     5 | low      |
| D30 | Mirrored icon seams lose the pointer's grab offset                                                                                                     | src/layout/desktop.ts:375 (flipEvent)                                                      |     5 |     1 | medium   |
| D31 | Mirrored icon strategies get different layout pointer coordinates during dispatch                                                                      | src/layout/desktop.ts:375 (flipEvent)                                                      |     5 |     1 | medium   |
| D32 | Mirroring a stack icon layer leaves its advertised tab rectangles unmirrored                                                                           | src/layout/desktop.ts:354 (flipResult)                                                     |     5 |     1 | medium   |
| D33 | An iconified window left in shade fallback loses its configured zoom control                                                                           | src/layout/desktop.ts:702 (compose)                                                        |     5 |     1 | medium   |
| D34 | Dragging a projected icon changes where the restored window opens                                                                                      | src/layout/desktop.ts:647 (compose)                                                        |     5 |     1 | medium   |
| D35 | A resize can overwrite a move-locked window's saved position                                                                                           | src/layout/desktop.ts:548 (resizeWindow)                                                   |     5 |     1 | medium   |
| D36 | Flat options that an inner config makes inactive still raise mutually-exclusive conflict warnings                                                      | src/layout/config-check.ts:274 (checkKeys)                                                 |     6 |     5 | low      |
| D37 | On a narrow desktop window, the window controls can cover the whole pointer drag band, so no part of it is left to drag                                | src/layout/desktop-controls.ts:160 (controlAffordances)                                    |     6 |     2 | medium   |
| D38 | Moving a window back to its zoom rectangle revives a stale restore record                                                                              | src/layout/desktop-controls.ts:107 (zoomOf)                                                |     6 |     1 | low      |
| D39 | Strategy config accepts non-plain objects (e.g. class instances, arrays) as nested option bags                                                         | src/layout/config-check.ts:134 (isPlainObject)                                             |     7 |     1 | low      |
| D40 | Zoom and restore discard a window's saved position while the window is clamped                                                                         | src/layout/desktop-controls.ts:219 (dispatchControl)                                       |     7 |     1 | medium   |
| D41 | A zoom-then-restore round trip permanently moves a cascaded sibling window                                                                             | src/layout/desktop-controls.ts:206 (dispatchControl)                                       |     7 |     2 | medium   |
| D42 | Column's conflict check warns that a count overrides the active options even though the column layout ignores that count                               | src/layout/column.ts:81 (columnStrategy.configConflicts)                                   |     8 |     2 | low      |
| D43 | When a short zoomed window is dragged, it is restored with its title band above the pointer instead of under it                                        | src/layout/desktop-controls.ts:257 (unzoomForDrag)                                         |     8 |     2 | medium   |
| D44 | A misspelled pocket dimension is accepted without a diagnostic and silently turns off column pocketing                                                 | src/layout/column.ts:79 (columnStrategy.configSpec)                                        |     9 |     1 | low      |
| D45 | The published ignored-conflict example uses an API shape that does not match ConfigConflict                                                            | src/layout/config-check.ts:75 (ConfigConflict)                                             |    10 |     1 | low      |
| D46 | Restoring a window that is both zoomed and shaded leaves it shaded                                                                                     | src/layout/desktop-controls.ts:200 (dispatchControl)                                       |    10 |     1 | low      |
| D47 | Config validation reports an active grid row cap as ignored                                                                                            | src/layout/config-check.ts:307 (checkKeys)                                                 |    11 |     2 | medium   |
| D48 | Zoom and restore throw away a window's individually stored coordinate                                                                                  | src/layout/desktop-controls.ts:236 (dispatchControl)                                       |    11 |     2 | low      |
| D49 | Config validation skips conflict checks when the options bag is class-backed                                                                           | src/layout/config-check.ts:156 (hasValidValue)                                             |    11 |     1 | low      |
| D50 | Column width validation accepts a width of zero, and the layout then silently switches to auto sizing                                                  | src/layout/column.ts:76 (columnStrategy)                                                   |    12 |     1 | low      |
| D51 | A desktop title button can cover a whole resize corner, so that corner can no longer be used to resize                                                 | src/layout/desktop-controls.ts:168 (controlAffordances)                                    |    12 |     1 | medium   |
| D52 | On a narrow window with both top resize corners active, every title control is dropped                                                                 | src/layout/desktop-controls.ts:173 (controlAffordances)                                    |    13 |     1 | low      |
| D53 | On a compact window, title controls cover the whole north resize edge handle                                                                           | src/layout/desktop-controls.ts:172 (controlAffordances)                                    |    13 |     1 | low      |
| D54 | Unzooming for a title drag restores the stale pre-zoom rectangle and overwrites a host resize made after zoom                                          | src/layout/desktop-controls.ts:279 (unzoomForDrag)                                         |    13 |     1 | medium   |
| D55 | Ignored-option diagnostics drop active blockers when options form a precedence chain                                                                   | src/layout/config-check.ts:320 (checkKeys)                                                 |    13 |     1 | low      |
| D56 | Title controls cover a configured side resize strip, so that side edge can no longer be used to resize                                                 | src/layout/desktop-controls.ts:184 (controlAffordances)                                    |    14 |     5 | medium   |
| D57 | On short windows, title controls cover the bottom (south) resize edge                                                                                  | src/layout/desktop-controls.ts:176 (controlAffordances)                                    |    14 |     4 | medium   |
| D58 | When a nested config bag is ignored, its options still raise conflict warnings                                                                         | src/layout/config-check.ts:334 (checkKeys)                                                 |    14 |     1 | low      |
| D59 | isPlainObject rejects ordinary objects from another realm, so config validation skips their nested keys                                                | src/layout/config-check.ts:141 (isPlainObject)                                             |    15 |     1 | low      |
| D60 | Exclusive-conflict diagnostics fire against a key that is already ignored for an unrelated reason                                                      | src/layout/config-check.ts:340 (checkKeys)                                                 |    17 |     2 | low      |
| D61 | Unzooming a shaded zoomed window for a drag loses the pointer's vertical grip offset                                                                   | src/layout/desktop-controls.ts:325 (unzoomForDrag)                                         |    17 |     2 | medium   |
| D62 | Config conflict checking can approve a grid config that makes the grid layout throw                                                                    | src/layout/config-check.ts:387 (checkKeys)                                                 |    19 |     2 | medium   |
| D63 | A bottom resize corner can suppress every title control even when there is room beside it                                                              | src/layout/desktop-controls.ts:177 (controlAffordances)                                    |    19 |     4 | medium   |
| D64 | A class-backed inner config is not recognized, so the checker reports conflicts among flat options the inner config makes unused                       | src/layout/config-check.ts:214 (hasValidValue)                                             |    20 |     2 | low      |
| D65 | Column reorders items that tie on both ordering criteria the README describes, instead of keeping their order                                          | src/layout/column.ts:167 (columnStrategy.layout)                                           |    20 |     1 | low      |
| D66 | Resize hit padding can cover the entire title-band drag slot, leaving no part of the band to drag                                                      | src/layout/desktop-controls.ts:178 (controlAffordances)                                    |    21 |     1 | low      |
| D67 | Zooming one cascaded window moves a sibling window even though that sibling is move-locked                                                             | src/layout/desktop-controls.ts:290 (dispatchControl)                                       |    23 |     5 | medium   |
| D68 | A nested desktop reports the same controls conflict twice                                                                                              | src/layout/desktop-controls.ts:74 (withControlConflicts)                                   |    23 |     2 | low      |
| D69 | An exclusive config group can report a key as conflicting with itself                                                                                  | src/layout/config-check.ts:418 (checkKeys)                                                 |    24 |     1 | low      |
| D70 | Grid config diagnostics treat a maxRows cap as in effect when the grid layout ignores it at runtime                                                    | src/layout/config-check.ts:403 (checkKeys)                                                 |    26 |     1 | medium   |
| D71 | A flat desktop icon option whose key the desktop wrapper also declares is checked only against the wrapper's spec, never against the icon layer's spec | src/layout/config-check.ts:269 (checkKeys)                                                 |    26 |     1 | low      |
| D72 | An active north resize edge makes controlAffordances drop every requested title control                                                                | src/layout/desktop-controls.ts:179 (controlAffordances)                                    |    27 |     1 | medium   |
| D73 | Mirroring corrupts rectangles that share a channel key                                                                                                 | src/layout/channel-rects.ts:34 (mapChannelRects)                                           |    28 |     5 | low      |
| D74 | Geometric containment forces unrelated channel rectangles to move together under tilt                                                                  | src/layout/channel-rects.ts:20 (mapChannelRects)                                           |    28 |     1 | low      |
| D75 | A literal flat key can capture a nested strategy's conflict                                                                                            | src/layout/config-check.ts:202 (hasValidValue)                                             |    28 |     2 | low      |
| D76 | Column accepts an incomplete pocket configuration and silently disables pocketing                                                                      | src/layout/column.ts:79 (columnStrategy.configSpec)                                        |    28 |     2 | low      |
| D77 | A window's zoom button stays actionable under a resize lock                                                                                            | src/layout/desktop-controls.ts:151 (controlBox)                                            |    28 |     1 | low      |
| D78 | Ordinary placement data partially matching the zoom record shape can crash zoom controls                                                               | src/layout/desktop-controls.ts:125 (zoomOf)                                                |    28 |     3 | low      |
| D79 | Resizing a window to its supported minimum size can drop every title control                                                                           | src/layout/desktop-controls.ts:215 (controlAffordances)                                    |    28 |     2 | low      |
| D80 | With two stacked flat desktop wrappers, a flat option is not checked against the innermost schema, hiding its mismatch                                 | src/layout/config-check.ts:245 (registerSharedFlatFields)                                  |    28 |     5 | medium   |
| D81 | Options inherited through the prototype still affect layout, but the conflict checks skip them, so conflicts among them are never reported             | src/layout/config-check.ts:195 (hasValidValue), src/layout/config-check.ts:292 (checkKeys) |    30 |     1 | low      |
| D82 | A class-backed inner options bag can switch the layout to another branch, yet the conflict warning for that switch is never raised                     | src/layout/config-check.ts:204 (hasValidValue)                                             |    31 |     1 | low      |
| D83 | An invalid control entry suppresses the diagnostic that the minimize shorthand is ignored                                                              | src/layout/config-check.ts:224 (hasValidValue)                                             |    32 |     1 | low      |
