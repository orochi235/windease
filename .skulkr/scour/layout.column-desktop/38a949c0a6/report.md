# layout.column-desktop: saturation

Repeated blind reviews of the area `layout.column-desktop` (6 files, 1642 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.0%). The next defect should cost about $0.25. `skulkr scour report layout.column-desktop` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       27 |       32.7 |    5.7 |    13.0% |       – |
| all sources | Chao2     |         4 |       27 |        4.0 |    5.7 |    13.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                   | where                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | A narrow masonry viewport can make items in disjoint columns overlap                     | src/layout/column.ts:130 (lowestRun)                           |     1 |     3 | medium   |
| D2  | Config validation treats inherited JavaScript properties as declared keys                | src/layout/config-check.ts:162 (checkKeys)                     |     1 |     4 | low      |
| D3  | The config checker drops conflict rules when descending into inner config                | src/layout/config-check.ts:206 (checkKeys)                     |     1 |     4 | medium   |
| D4  | Tall explicit cells force the grid to allocate all preceding rows                        | src/layout/cell-packer.ts:58 (CellMask.write)                  |     1 |     3 | low      |
| D5  | A reservation inside a without probe corrupts occupancy bookkeeping                      | src/layout/cell-packer.ts:126 (CellPacker.without)             |     1 |     1 | low      |
| D6  | East and south resizing can move the opposite edge of a clamped window                   | src/layout/desktop.ts:504 (resizeWindow)                       |     1 |     4 | medium   |
| D7  | A zero minimum lets edge resizing make the window unplaced                               | src/layout/desktop.ts:203 (edgeRange)                          |     1 |     2 | medium   |
| D8  | A vertical-only drag can move a zoomed window horizontally                               | src/layout/desktop-controls.ts:255 (unzoomForDrag)             |     1 |     4 | medium   |
| D9  | Zoom restoration uses the moved pointer to compute the original grip                     | src/layout/desktop-controls.ts:255 (unzoomForDrag)             |     1 |     2 | medium   |
| D10 | A zero-sized viewport can make zoom strand a window with no controls                     | src/layout/desktop-controls.ts:210 (dispatchControl)           |     1 |     2 | medium   |
| D11 | Desktop drops the live pointer before laying out its icon layer                          | src/layout/desktop.ts:560 (compose)                            |     1 |     2 | medium   |
| D12 | Mirroring the icon layer leaves sticky icons attached to the wrong edge                  | src/layout/desktop.ts:322 (flipResult)                         |     1 |     4 | medium   |
| D13 | Inner icon depth can put an icon above a desktop window                                  | src/layout/desktop.ts:578 (compose)                            |     1 |     4 | medium   |
| D14 | Iconifying a window drops its hide lock from strip seam policy                           | src/layout/desktop.ts:371 (layers)                             |     1 |     1 | low      |
| D15 | The icon layer writes its page assignment to arriving desktop windows                    | src/layout/desktop.ts:529 (desktopStrategy)                    |     1 |     1 | low      |
| D16 | A full icon layer can reject an unrelated desktop window drop                            | src/layout/desktop.ts:529 (desktopStrategy)                    |     1 |     1 | medium   |
| D17 | Config diagnostics can throw while describing an invalid option                          | src/layout/config-check.ts:213 (checkKeys)                     |     2 |     2 | low      |
| D18 | Resizing a minimized icon can resize the underlying window instead                       | src/layout/desktop.ts:371 (layers)                             |     2 |     2 | medium   |
| D19 | Resizing a grid track in the nested icon config writes to the wrong config bag           | src/layout/desktop.ts:683 (desktopStrategy.dispatchAffordance) |     2 |     2 | medium   |
| D20 | A regular window can reserve a phantom icon cell during a drop preview                   | src/layout/desktop.ts:572 (desktopStrategy compose)            |     2 |     1 | medium   |
| D21 | Minimizing can remove the only restore control                                           | src/layout/desktop.ts:586 (desktopStrategy compose)            |     2 |     2 | medium   |
| D22 | Move-locked windows advertise left and top resize ranges that cannot be used             | src/layout/desktop.ts:263 (resizeAffordances)                  |     2 |     1 | low      |
| D23 | The outer desktop intercepts affordance controls that belong to a nested inner desktop   | src/layout/desktop.ts:144 (isOwnAffordance)                    |     3 |     1 | low      |
| D24 | A narrow masonry item makes each wide item's column search quadratic in the column count | src/layout/column.ts:122 (lowestRun)                           |     4 |     1 | medium   |
| D25 | Mirroring a strip seam can arm the wrong pane for destruction                            | src/layout/desktop.ts:305 (flipAffordance)                     |     4 |     1 | high     |
| D26 | An icon strip can hide an icon without drawing its reveal handle                         | src/layout/desktop.ts:560 (compose)                            |     4 |     1 | medium   |
| D27 | A flat icon overflow option works but is diagnosed as invalid                            | src/layout/desktop.ts:657 (desktopStrategy)                    |     4 |     1 | low      |
