## A full end-aligned overlap strip advertises leftward travel that the drag cannot use
- where: src/layout/strip/drag/dispatch.ts:123 (dispatchStrip)
- scenario: Set `justify: 'end'` and `overflowMode: 'overlap'` in a 200px strip with two 100px fixed panes. The first seam advertises travel from 100px down to 0px. Drag it 20px left or press Home and it stays at 100px. It should trade width with the second pane as the advertised full-row range promises.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts, src/layout/strip/layout.ts
- size: function
- cause: the overlap solver assumes the trailing pane holds while the full end-aligned bounds assume it grows
- confidence: sure

## Redistribute bounds omit the cutoff that keeps unplaced panes withheld
- where: src/layout/strip/bounds.ts:47 (boundsFor)
- scenario: Use a 300px unplaced strip with fixed requests of 100px, 250px, and 100px in that order. The middle pane is withheld. The first seam advertises a 0px lower endpoint, but Home or a leftward drag stalls around 50px because further shrinking would admit the withheld pane. The reported endpoint and atMin should agree with dispatch.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/layout.ts
- size: function
- cause: only neighbor bounds use admission-limited ranges
- confidence: sure

## A neighbor seam can jump from a blocked share straight to zero
- where: src/layout/strip/drag/admission.ts:37 (admittedTarget)
- scenario: Use a 300px unplaced neighbor strip with A carrying share 1 and preferred width 150px, and B carrying a fixed 150px width. A renders at 150px. Dragging the seam 10px left does nothing because A's share still costs 150px for admission and B would cost 160px. Dragging 150px left in one move makes A switch to 0px and B jump to 300px. The seam advertises a continuous range to zero even though every intermediate extent is blocked.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts, src/layout/strip/drag/stored.ts
- size: design
- cause: admission depends on the stored size representation and the endpoint search assumes a contiguous range
- confidence: sure

## A scroll pane without a maxSize stops growing where a capped pane can continue
- where: src/layout/strip/bounds.ts:29 (resizeCeiling)
- scenario: In a 300px scroll strip, give A a fixed width of 300px and B a fixed width and minimum of 100px. Drag A's seam 50px right while the row is scrolled to expose it. A stays at 300px and the seam reports atMax. Adding a 500px maxSize to A makes the same drag grow it to 350px. Omitting a ceiling should still permit growth past the viewport in scroll mode.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: the missing intrinsic maximum is replaced by a viewport-based ceiling
- confidence: sure

## A neighbor drag permanently replaces an untouched sibling's preferred sizing
- where: src/layout/strip/drag/stored.ts:161 (pinRest)
- scenario: Give three panes preferred widths of 100px in a 400px neighbor strip. Drag the first seam right by 20px. The third pane stays at 100px during the drag, but gets a new fixed 100px placement. If the host subsequently raises its preferred width to 150px, that pane stays at 100px. The neighbor contract leaves the third pane alone, including its response to subsequent hint changes.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts, src/layout/strip/drag/admission.ts
- size: design
- cause: holding a sibling's rendered width during the drag persists a replacement for its sizing mode
- confidence: sure

## Dragging a blocked seam can resize panes on its other side without moving the seam
- where: src/layout/strip/drag/travel.ts:53 (shareOut)
- scenario: Use three fixed 100px panes in a 300px strip, with the third pane's minimum at 100px. Drag the second seam 40px right. It remains at x=200 because the third pane cannot shrink, yet the first two widths become 60px and 140px. Travel blocked by the third pane should stop at the seam instead of resizing the first two panes behind the pointer.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: redistribution counts width taken from before the seam as forward seam travel
- confidence: sure

## A roomy drag freezes measured panes that gave up no width
- where: src/layout/strip/drag/dispatch.ts:166 (dispatchStrip)
- scenario: Put a fixed 100px pane, a content-sized pane measured at its 100px minimum, and another fixed 100px pane in a 350px strip. Drag the first seam 70px right. The last pane gives up 20px after the 50px of free space is used, and the content pane gives up nothing. Dispatch still writes 100px to that pane's placement, so a subsequent measurement of 120px is ignored. Its content sizing should survive the unrelated resize.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the roomy branch copies unchanged entries from shareOut into the write set
- confidence: sure

## Omitting defaultItemSize differs from explicitly setting its documented default
- where: src/layout/strip/config.ts:12 (StripConfig.defaultItemSize)
- scenario: Lay out a fixed 100px pane and a hintless second pane at width 300px with fill false. Omitting defaultItemSize gives the second pane 200px, while explicitly setting it to 0 gives that pane 0px. The option documents 0px as the default, so consumers cannot use the documented default to predict the layout.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: line
- cause: the mixed row path checks whether the default was explicitly supplied
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 8 findings, files read: 7 -->
