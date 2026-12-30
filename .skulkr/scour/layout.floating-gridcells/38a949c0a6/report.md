# layout.floating-gridcells: saturation

Repeated blind reviews of the area `layout.floating-gridcells` (6 files, 1298 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.24. `skulkr ledger report layout.floating-gridcells` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       14 |  14 |       14 |  14 |   0 |          – |      – |        – | $0.26 |    $0.02 |     2.2 |
|   2 | codex  |       13 |   3 |       17 |   7 |  10 |       18.2 |    1.2 |     6.7% | $0.44 |    $0.04 |     2.2 |
|   3 | codex  |       14 |   2 |       19 |   7 |   2 |       27.2 |    8.2 |    13.3% | $0.46 |    $0.06 |     2.2 |
|   4 | codex  |       11 |  11 |       30 |  18 |   2 |       90.8 |   60.8 |    32.2% | $0.82 |    $0.07 |     3.3 |
|   5 | codex  |       12 |   5 |       35 |  16 |   9 |       46.4 |   11.4 |    19.5% | $0.75 |    $0.08 |     4.2 |
|   6 | codex  |        9 |   4 |       39 |  19 |   6 |       64.1 |   25.1 |    23.1% | $0.58 |    $0.08 |     2.8 |
|   7 | codex  |        8 |   1 |       40 |  17 |   9 |       53.8 |   13.8 |    17.8% | $0.53 |    $0.10 |     2.4 |
|   8 | codex  |        4 |   4 |       44 |  21 |   9 |       65.4 |   21.4 |    22.0% | $0.43 |    $0.10 |     2.4 |
|   9 | codex  |        6 |   3 |       47 |  22 |  11 |       66.6 |   19.6 |    21.5% | $0.48 |    $0.10 |     2.6 |
|  10 | codex  |        6 |   2 |       49 |  24 |  10 |       74.9 |   25.9 |    22.9% | $0.46 |    $0.11 |     3.5 |
|  11 | codex  |        8 |   8 |       57 |  32 |  10 |      103.5 |   46.5 |    29.0% | $0.57 |    $0.10 |     3.1 |
|  12 | codex  |        9 |   4 |       61 |  31 |  15 |       90.4 |   29.4 |    25.2% | $0.49 |    $0.10 |     2.5 |
|  13 | codex  |        9 |   6 |       67 |  37 |  12 |      119.7 |   52.7 |    28.8% | $0.61 |    $0.10 |     3.4 |
|  14 | codex  |        8 |   2 |       69 |  37 |  12 |      122.0 |   53.0 |    27.1% | $0.60 |    $0.11 |     3.4 |
|  15 | codex  |        6 |   2 |       71 |  38 |  12 |      127.2 |   56.2 |    26.5% | $0.51 |    $0.11 |     2.9 |
|  16 | codex  |        5 |   5 |       76 |  43 |  12 |      148.2 |   72.2 |    29.2% | $0.41 |    $0.11 |     2.6 |
|  17 | codex  |        4 |   2 |       78 |  43 |  14 |      140.2 |   62.2 |    28.3% | $0.44 |    $0.11 |     2.8 |
|  18 | codex  |        8 |   6 |       84 |  48 |  14 |      161.7 |   77.7 |    30.1% | $0.43 |    $0.11 |     3.3 |
|  19 | codex  |        5 |   2 |       86 |  48 |  16 |      154.2 |   68.2 |    29.1% | $0.42 |    $0.11 |     7.4 |
|  20 | codex  |        3 |   2 |       88 |  49 |  17 |      155.1 |   67.1 |    29.2% | $0.34 |    $0.11 |     7.7 |
|  21 | codex  |        4 |   1 |       89 |  49 |  17 |      156.3 |   67.3 |    28.5% | $0.34 |    $0.12 |     2.5 |
|  22 | codex  |        3 |   3 |       92 |  52 |  17 |      167.9 |   75.9 |    29.8% | $0.70 |    $0.12 |     3.8 |
|  23 | codex  |        4 |   3 |       95 |  54 |  18 |      172.5 |   77.5 |    30.3% | $0.62 |    $0.12 |     3.4 |
|  24 | codex  |        5 |   3 |       98 |  56 |  18 |      181.5 |   83.5 |    30.6% | $0.55 |    $0.13 |     2.9 |
|  25 | codex  |        3 |   2 |      100 |  58 |  18 |      189.7 |   89.7 |    31.2% | $0.59 |    $0.13 |     2.9 |
|  26 | codex  |        4 |   3 |      103 |  60 |  19 |      194.1 |   91.1 |    31.6% | $0.56 |    $0.13 |     2.9 |
|  27 | codex  |        3 |   1 |      104 |  60 |  20 |      190.7 |   86.7 |    31.1% | $0.75 |    $0.14 |     3.8 |
|  28 | codex  |        5 |   5 |      109 |  65 |  20 |      210.9 |  101.9 |    32.9% | $0.71 |    $0.14 |     4.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        5 |          – |      – |        – |       – |
| all sources | Chao2     |        28 |      109 |       28.0 |  101.9 |    32.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                | where                                                          | first | codex | severity |
|------|---------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1   | Largest-empty-rectangle search takes cubic time on staggered obstacles                                                                | src/layout/empty-rect.ts:52 (largestEmptyRect)                 |     1 |     3 | medium   |
| D2   | Floating wrapper drops the hover point before laying out its inner strategy                                                           | src/layout/floating.ts:301 (compose)                           |     1 |     3 | medium   |
| D3   | A float dragged over an empty inner grid cell is also projected into the grid                                                         | src/layout/floating.ts:317 (compose)                           |     1 |     1 | medium   |
| D4   | Corner mode can keep a float filling its previous zone                                                                                | src/layout/floating.ts:323 (compose)                           |     1 |     3 | medium   |
| D5   | Floating strategy documentation puts the floating flag in the wrong bag                                                               | src/layout/floating.ts:272 (floatingStrategy)                  |     1 |     1 | low      |
| D6   | Forwarded dispatch reads the outermost state at every nesting level                                                                   | src/layout/forward.ts:120 (forwardInner)                       |     1 |     1 | medium   |
| D7   | Compact grids can leave available capacity empty after a collision                                                                    | src/layout/grid-cells.ts:124 (compactCells)                    |     1 |     3 | medium   |
| D8   | Same-grid cell preview changes the compacting tie-break order                                                                         | src/layout/grid-drop.ts:16 (projectGridDrop)                   |     1 |     3 | medium   |
| D9   | A later celled sibling can block growth it loses to in the actual grid                                                                | src/layout/grid-reach.ts:112 (spanReacher)                     |     1 |     2 | medium   |
| D10  | A flowed item's resize ceiling can make the item disappear                                                                            | src/layout/grid-reach.ts:228 (spanReacher)                     |     1 |     3 | medium   |
| D11  | Uncapped flowed items can have a resize maximum below their current span                                                              | src/layout/grid-reach.ts:52 (spanReacher)                      |     1 |     3 | medium   |
| D12  | A span resize can replace a visible sibling with a previously withheld sibling                                                        | src/layout/grid-reach.ts:134 (probeReach)                      |     1 |     3 | medium   |
| D13  | Ordinary removal retains floating coordinates indefinitely                                                                            | src/layout/floating.ts:455 (float.release)                     |     1 |     3 | medium   |
| D14  | Inner placements can draw above the floating layer                                                                                    | src/layout/floating.ts:183 (rectOf)                            |     1 |     3 | medium   |
| D15  | A filled floating item loses its original grab point during a drag                                                                    | src/layout/floating.ts:213 (dragFill)                          |     2 |     1 | medium   |
| D16  | The grid resize calculation can withhold a seam from the pinned item that wins the collision                                          | src/layout/grid-reach.ts:63 (spanReacher)                      |     2 |     1 | medium   |
| D17  | A rejected wrapped grid preview can replace the incumbent with the dragged item                                                       | src/layout/forward.ts:230 (forwardPreview)                     |     2 |     2 | medium   |
| D18  | Fill snapping picks a pane that is hidden underneath another pane                                                                     | src/layout/floating.ts:189 (paneAt)                            |     3 |     1 | medium   |
| D19  | When floating strategies are nested, the inner strategy's drag handle stops working                                                   | src/layout/floating.ts:382 (floatingStrategy.reduce)           |     3 |     1 | low      |
| D20  | In a compact grid, an unpinned explicit cell can take the last slot before a pinned item gets it                                      | src/layout/grid-cells.ts:84 (reserveCells)                     |     4 |     6 | medium   |
| D21  | A flow pin whose span cannot fit leaves a capacity slot empty                                                                         | src/layout/grid-cells.ts:95 (reserveCells)                     |     4 |     3 | medium   |
| D22  | Shrinking a span by one cell can evict a sibling even though the resize handle says the span fits                                     | src/layout/grid-reach.ts:202 (spanReacher, reachOn)            |     4 |     5 | medium   |
| D23  | A rejected drop through an assigned page wrapper leaves a page that holds only the ghost                                              | src/layout/forward.ts:324 (forwardPreview)                     |     4 |     2 | medium   |
| D24  | Nested config writes within one forwarded dispatch overwrite earlier writes from the same dispatch                                    | src/layout/forward.ts:183 (forwardInner, dispatchAffordance)   |     4 |     2 | medium   |
| D25  | Forwarded landing hooks receive IDs of children the wrapper keeps out of the inner layout                                             | src/layout/forward.ts:225 (forwardInner, land)                 |     4 |     1 | medium   |
| D26  | The pointer passed to the forwarded layout is not translated out of the outer coordinate system                                       | src/layout/forward.ts:121 (forwardInner, event)                |     4 |     4 | medium   |
| D27  | A sized floating arrival is drawn in a preview that reports it was never placed                                                       | src/layout/floating.ts:351 (floatingStrategy, compose)         |     4 |     4 | medium   |
| D28  | A keyboard nudge can move a filled panel into the pane opposite the nudge direction                                                   | src/layout/floating.ts:238 (dragFill)                          |     4 |     1 | medium   |
| D29  | A new floating panel whose ID collides with an Object prototype key (e.g. toString) gets invalid coordinates on its first drag        | src/layout/floating.ts:457 (floatingStrategy, reduce)          |     4 |     2 | low      |
| D30  | Floating layout does not report overflow when a panel is larger than the container                                                    | src/layout/floating.ts:402 (floatingStrategy, compose)         |     4 |     2 | medium   |
| D31  | Explicit cells can leave a pinned span with no room even though the pin fits when placed alone                                        | src/layout/grid-cells.ts:102 (reserveCells)                    |     5 |     1 | medium   |
| D32  | A floating drop can be refused because of tiles whose capacity the floating drop never uses                                           | src/layout/floating.ts:429 (floatingStrategy)                  |     5 |     2 | medium   |
| D33  | The ranks floating layout assigns do not match the documented z values                                                                | src/layout/floating.ts:387 (floatingStrategy.compose)          |     5 |     1 | low      |
| D34  | Under a perspective warp, forwarded reducers lose the geometry they need to invert their handles                                      | src/layout/forward.ts:145 (forwardInner.reduce)                |     5 |     1 | medium   |
| D35  | A direct cell preview can drop the arriving child's span                                                                              | src/layout/grid-drop.ts:19 (projectGridDrop)                   |     5 |     1 | low      |
| D36  | A floating child whose ID is an inherited Object key skips its default anchor in compose                                              | src/layout/floating.ts:381 (compose)                           |     6 |     2 | low      |
| D37  | A filled floating panel drifts away from its sticky pane when the container scrolls                                                   | src/layout/floating.ts:381 (compose)                           |     6 |     1 | medium   |
| D38  | Grid resize reach ignores columns the grid could add, so the reported maximum span is too low                                         | src/layout/grid-reach.ts:238 (spanReacher)                     |     6 |     1 | medium   |
| D39  | Grid packing drops legacy span values from layout items that callers build themselves                                                 | src/layout/grid-cells.ts:39 (clampSpan)                        |     6 |     1 | low      |
| D40  | A float's first drag can fail to move it out of its seeded top-left corner                                                            | src/layout/floating.ts:499 (floatingStrategy reduce)           |     7 |     1 | medium   |
| D41  | A measured floating panel with no preferred size is refused when dropped into a floating grid                                         | src/layout/floating.ts:470 (floatingStrategy.canAccept)        |     8 |     2 | medium   |
| D42  | A floating panel dragged off a scrolled sticky zone fills the wrong row because dragFill ignores the scroll offset                    | src/layout/floating.ts:252 (dragFill)                          |     8 |     2 | medium   |
| D43  | Switching to fill snapping leaves the old corner anchors active in rectOf                                                             | src/layout/floating.ts:198 (rectOf)                            |     8 |     1 | low      |
| D44  | A forwarded fast preview is given the already-reordered children as its current order                                                 | src/layout/forward.ts:331 (forwardPreview)                     |     8 |     1 | medium   |
| D45  | Floating move handles check the resize lock instead of the move lock                                                                  | src/layout/floating.ts:428 (floatingStrategy)                  |     9 |     1 | medium   |
| D46  | A corner position can be unreachable by a drag even though a float would render at that same position                                 | src/layout/floating.ts:557 (floatingStrategy.reduce)           |     9 |     1 | medium   |
| D47  | When two children tie in a compact grid and the later one is pinned, the earlier child can be dropped                                 | src/layout/grid/cells.ts:146 (compactCells)                    |     9 |     1 | medium   |
| D48  | A null fast preview from a wrapped strategy can suppress a valid incoming preview                                                     | src/layout/forward.ts:393 (forwardPreview)                     |    10 |     1 | medium   |
| D49  | Grid reorder previews keep a cell supplied through legacy meta when they should drop it                                               | src/layout/grid/drop.ts:26 (projectGridDrop)                   |    10 |     1 | medium   |
| D50  | A free floating window being dragged does not detect a sticky pane that has scrolled into view                                        | src/layout/floating.ts:251 (dragFill)                          |    11 |     4 | medium   |
| D51  | A pane-anchored float loses its position when the anchoring pane disappears                                                           | src/layout/floating.ts:183 (resolveOrigin)                     |    11 |     1 | low      |
| D52  | Whether a float drop is admitted depends on whether the wrapped tiler implements its own admission check                              | src/layout/floating.ts:500 (floatingStrategy)                  |    11 |     1 | medium   |
| D53  | The grid's cell-fit refusal is also applied to floating children, so valid float drops are refused                                    | src/layout/floating.ts:519 (floatingStrategy)                  |    11 |     1 | medium   |
| D54  | Forwarded affordance dispatch is given hidden slots computed in the wrong coordinate frame                                            | src/layout/forward.ts:226 (forwardInner)                       |    11 |     5 | medium   |
| D55  | Forwarded fast previews keep hidden slots indexed against the order from before the drop                                              | src/layout/forward.ts:392 (forwardPreview)                     |    11 |     5 | medium   |
| D56  | A forwarded fast preview overwrites a strategy state that is validly null                                                             | src/layout/forward.ts:353 (forwardPreview)                     |    11 |     3 | medium   |
| D57  | A seam from the tiled grid intercepts clicks inside the first floating window                                                         | src/layout/floating.ts:409 (compose)                           |    11 |     3 | medium   |
| D58  | A float whose natural measurement is zero is hidden even though it has a usable preferred size                                        | src/layout/floating.ts:151 (sizeOf)                            |    12 |     2 | medium   |
| D59  | An inner strategy cannot hand a wrapped fast preview back to the host for default handling                                            | src/layout/forward.ts:387 (forwardPreview)                     |    12 |     1 | medium   |
| D60  | Fill mode ignores the documented default anchor for newly placed floats                                                               | src/layout/floating.ts:201 (rectOf)                            |    12 |     1 | low      |
| D61  | Forwarded arrival hooks write nested strategy config at the top level instead of at their nesting level                               | src/layout/forward.ts:260 (forwardInner)                       |    12 |     1 | low      |
| D62  | A float dragged onto a scrolled sticky pane fills the row beneath it                                                                  | src/layout/floating.ts:252 (dragFill)                          |    13 |     2 | medium   |
| D63  | Repeated arrow presses past a filled pane at the container edge make the float alternate between full and free size                   | src/layout/floating.ts:263 (dragFill)                          |    13 |     1 | medium   |
| D64  | Nested floating and desktop grids lose the drop policy during cell hit testing                                                        | src/layout/forward.ts:298 (forwardInner cellAt)                |    13 |     1 | medium   |
| D65  | A wrapped fast preview can reject a reorder that its fallback layout visibly performs                                                 | src/layout/forward.ts:395 (forwardPreview)                     |    13 |     3 | medium   |
| D66  | Floating passes tiled previews an insertion index that still counts floats                                                            | src/layout/floating.ts:393 (compose)                           |    13 |     1 | low      |
| D67  | A second forwarded config write can erase an update made by a synchronous listener                                                    | src/layout/forward.ts:216 (forwardInner dispatchAffordance)    |    13 |     1 | low      |
| D68  | Wrapping a cursor-driven fast preview turns it into an append instead of an insert at the cursor                                      | src/layout/forward.ts:379 (forwardPreview)                     |    14 |     1 | medium   |
| D69  | Corner-snapped floating windows do not follow their frozen pane when the container scrolls                                            | src/layout/floating.ts:434 (compose)                           |    14 |     1 | medium   |
| D70  | Dragging a window out of a fill zone that sits below the fold can move the window offscreen                                           | src/layout/floating.ts:268 (dragFill)                          |    15 |     1 | medium   |
| D71  | Forwarding an index preview erases the dragged incumbent's original cell before the inner fast-preview hook runs                      | src/layout/forward.ts:369 (forwardPreview)                     |    15 |     1 | low      |
| D72  | Floating drops the hover point when asking which tiled children are shown                                                             | src/layout/floating.ts:578 (shownChildren)                     |    16 |     2 | medium   |
| D73  | A direct preview of a floating arrival reserves a tile in the inner layout                                                            | src/layout/floating.ts:466 (compose)                           |    16 |     2 | medium   |
| D74  | Corner snapping ignores where a scrolled sticky pane is painted                                                                       | src/layout/floating.ts:675 (reduce)                            |    16 |     3 | medium   |
| D75  | Fill snapping changes the size of resize-locked children                                                                              | src/layout/floating.ts:328 (dragFill)                          |    16 |     1 | medium   |
| D76  | Mirrored grid span drags start from the reflected span                                                                                | src/layout/frame-fields.ts:324 (payloadHandlers.press)         |    16 |     5 | medium   |
| D77  | Forwarded point adapters leave the press origin in the outer frame                                                                    | src/layout/forward.ts:196 (forwardInner)                       |    17 |     1 | medium   |
| D78  | A floating pane anchored to scrolling content is clamped to the viewport                                                              | src/layout/floating.ts:687 (floatingStrategy.reduce)           |    17 |     1 | medium   |
| D79  | Renaming a default-position floating child to an inherited object key loses its seed                                                  | src/layout/floating.ts:621 (floatingStrategy.renameChild)      |    18 |     1 | low      |
| D80  | Forwarded grid admission drops the container's displacement policy                                                                    | src/layout/forward.ts:356 (forwardInner.canAccept)             |    18 |     1 | medium   |
| D81  | Floating's nested grid can lay out a drop with a different collision policy from its cell probe                                       | src/layout/floating.ts:482 (floatingStrategy.compose)          |    18 |     1 | medium   |
| D82  | Floating layout ignores the collapsed size of an empty container                                                                      | src/layout/floating.ts:140 (sizeOf)                            |    18 |     1 | medium   |
| D83  | Inner navigation can suppress arrow movement from a floating sibling                                                                  | src/layout/floating.ts:596 (floatingStrategy hook composition) |    18 |     2 | medium   |
| D84  | Fill snapping can select a covered pane when tiled depths tie                                                                         | src/layout/floating.ts:239 (paneAt)                            |    18 |     1 | low      |
| D85  | Floating panels ignore fixed placement sizes                                                                                          | src/layout/floating.ts:140 (sizeOf)                            |    19 |     2 | medium   |
| D86  | Floating drag handles can paint below forwarded tiled handles                                                                         | src/layout/floating.ts:502 (compose)                           |    19 |     2 | medium   |
| D87  | When a corner-snap target pane disappears, the float is restored to its snapped origin instead of its free position                   | src/layout/floating.ts:196 (resolveOrigin)                     |    20 |     1 | low      |
| D88  | Keyboard fill snapping targets a sticky pane's unscrolled geometry instead of where it is painted after scrolling                     | src/layout/floating.ts:299 (dragFill)                          |    20 |     1 | medium   |
| D89  | A replacement tile inherits an overlay's old snap target when it reuses an ID                                                         | src/layout/floating.ts:611 (floatingStrategy.depart)           |    21 |     1 | medium   |
| D90  | Floating suppresses same-container reorder previews supplied to the strategy                                                          | src/layout/floating.ts:512 (compose)                           |    22 |     1 | medium   |
| D91  | Corner dragging can start behind the displayed position of a sticky float                                                             | src/layout/floating.ts:790 (reduce)                            |    22 |     5 | medium   |
| D92  | Forwarded land hooks receive a Store that the public floatNode helper rejects                                                         | src/layout/forward.ts:146 (forwardConfig)                      |    22 |     1 | medium   |
| D93  | A corner-mode float dragged past the container edge starts moving away from the edge before the pointer has returned to it            | src/layout/floating.ts:796 (floatingStrategy.reduce)           |    23 |     1 | medium   |
| D94  | Wrapping strip in floating drops the tiled children's minimum size                                                                    | src/layout/floating.ts:652 (floatingStrategy)                  |    23 |     2 | medium   |
| D95  | Removing a snap pane that has reflowed sends the anchored float back to its old position instead of leaving it where it was displayed | src/layout/floating.ts:692 (floatingStrategy.depart)           |    23 |     2 | medium   |
| D96  | Promoting a floated survivor saves its temporary strategy size as its original size                                                   | src/layout/float-size-record.ts:72 (rebaseFloatSizeRecord)     |    24 |     1 | low      |
| D97  | Forwarding changes an omitted acceptance context into an empty object                                                                 | src/layout/forward.ts:367 (forwardInner)                       |    24 |     1 | low      |
| D98  | Mirrored resize handles keep directional cursors pointing toward the original edge                                                    | src/layout/frame-fields.ts:271 (affordanceHandlers)            |    24 |     1 | low      |
| D99  | Switching from fill to corner snapping discards a resize-locked window's retained size                                                | src/layout/floating.ts:817 (floatingStrategy.reduce)           |    25 |     2 | medium   |
| D100 | A grid resize handle can resize a resize-locked window that is snapped to the grid                                                    | src/layout/floating.ts:543 (floatingStrategy.compose)          |    25 |     1 | medium   |
| D101 | Floating drag geometry loses the inner layout's hidden slots                                                                          | src/layout/floating.ts:747 (floatingStrategy.reduce)           |    26 |     1 | medium   |
| D102 | Keyboard movement cannot detach a float from a zone that fills the viewport                                                           | src/layout/floating.ts:351 (dragFill)                          |    26 |     1 | medium   |
| D103 | A flowed pager can dispatch an affordance with a different page's children                                                            | src/layout/forward.ts:295 (forwardInner.dispatchAffordance)    |    26 |     1 | medium   |
| D104 | A float fills the pane behind the one the pointer is over                                                                             | src/layout/floating.ts:279 (paneAt)                            |    27 |     1 | medium   |
| D105 | Docking can delete caller-owned sizeRecord metadata that has no written preferred size                                                | src/layout/float-size-record.ts:25 (isFloatSizeRecord)         |    28 |     1 | medium   |
| D106 | A resize-locked float can shrink when its filled tile is removed                                                                      | src/layout/floating.ts:525 (detach)                            |    28 |     1 | medium   |
| D107 | Removing a sticky anchor sends its float back to the unscrolled position                                                              | src/layout/floating.ts:545 (detach)                            |    28 |     1 | medium   |
| D108 | A float hook that clears a fixed size loses the size on docking                                                                       | src/layout/float-size-record.ts:93 (claimStrategySize)         |    28 |     1 | medium   |
| D109 | Warped strip resize trials can select a different page from the actual drag                                                           | src/layout/forward.ts:294 (forwardInner)                       |    28 |     1 | low      |
