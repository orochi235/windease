## Unplaced mode shrinks preferred-size panes that should be withheld
- where: src/layout/strip/placed.ts:46 (placedOf)
- scenario: In a 200px unplaced strip, give the first two panes preferred widths of 120px and the last pane an explicit width of 300px. The last pane switches capacity selection away from hints, so both leading panes pass the fit test at a cost of zero. Once the oversized last pane is withheld, row sizing re-enables hints and squeezes the leading pair to 100px each. At their full preferred sizes only the first fits.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: capacity selection and sizing resolve hint precedence against different sets of panes
- confidence: sure

## An overlapping strip can overflow because it fits the last pane's edge alone
- where: src/layout/strip/row.ts:194 (overlapSpacing)
- scenario: Put fixed-width panes of 120, 120 and 10px in a 150px overlap strip with the default 24px peek and no gap. The strategy applies 50px of overlap, putting the last pane's trailing edge at 150px and the middle pane's at 190px. Applying 90px of overlap would fit all three panes while retaining at least 30px of the first and at least 110px of the middle pane.
- evidence: read
- severity: medium
- size: function
- cause: overlap fit calculation assumes the last pane has the furthest trailing edge
- confidence: sure

## A scroll seam advertises a maximum it can drag past
- where: src/layout/strip/bounds.ts:43 (rawBoundsFor)
- scenario: In a 300px scroll strip, give the first pane an explicit 350px width and a 500px maximum, and the next pane 100px. The seam advertises its current width as 350px, its maximum as 300px, and atMax as true. A pointer drag can nevertheless grow that pane to 500px because dispatch uses the pane's ceiling in scroll mode.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: bounds use the viewport budget for scroll-mode resize
- confidence: sure

## Share-only rows with slack can ignore a seam drag
- where: src/layout/strip/drag/stored.ts:67 (toStored)
- scenario: In a 300px strip with two equal shares and a 100px maximum on each pane, shrink the first pane by 20px. Layout starts at 100/100. The gesture stores 80/300 as the first share, and normalization plus the caps still render 100/100. The seam should be able to move to 80/100, or advertise the actual limit if that state is unsupported.
- evidence: read
- severity: medium
- size: design
- cause: pixel-to-share conversion assumes unused space stays unused when shares are normalized
- confidence: sure

## Dragging outward at a hard limit can convert an entire preferred-size row to fixed pixels
- where: src/layout/strip/drag/dispatch.ts:163 (dispatchStrip)
- scenario: In a 300px strip with two 100px preferred widths and a 100px maximum on the first pane, drag its seam outward. The resize clamps to the current width, but the no-op guard only runs with step enabled. The roomy branch writes the first pane's width and pinRest writes the second pane's width to keep it from filling the row. Future preferred-size changes are ignored even though the seam never moved.
- evidence: read
- severity: medium
- size: line
- cause: unchanged-size early return is limited to stepped strips
- confidence: sure

## Strip ignores fixed sizes and shares supplied through the deprecated LayoutItem.meta field
- where: src/layout/strip/extent.ts:20 (explicitAxis)
- scenario: A headless caller passes a tab with `meta: { size: { w: 200 }, sticky: true }`, the input used by the strip sticky tests, with no placement field. The sticky flag is read via placementOf, but the size is ignored and a default non-fill strip gives the tab zero width. The same mismatch affects shares supplied through meta. Explicit placement keys should still win when both bags supply the same key.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts
- size: function
- cause: extent readers and simulated writes bypass the placement compatibility accessor
- confidence: sure

## A stepped redistribute drag writes a size below the pane's floor
- where: src/layout/strip/drag/dispatch.ts:138 (sizeFor)
- scenario: With step 10, give the first pane width 45px, min 43px and max 47px, with a 50px pane after it and ample room. Layout initially preserves 45px because the interval contains no multiple of 10. A 1px left drag rounds to 40px, raises it to 50px for the floor, then rounds it down to 40px for the cap. The stored width renders below the floor, where the seam should have stayed put.
- evidence: read
- severity: medium
- size: function
- cause: sequential quantized clamps do not handle an interval with no legal step
- confidence: sure

## A trailing seam advertises unreachable offsets when the strip is stepped
- where: src/layout/strip/bounds.ts:114 (trailingBounds)
- scenario: In an 88px end-justified strip with step 10 and fixed panes of 40 and 43px, the trailing seam is at 45px and advertises a minimum of 40px. Home requests 5px of travel, but the next pane can grow only to 48px, short of the next 50px step, so the seam stays at 45px. The bounds should advertise the reachable offset.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: trailing bounds expose continuous travel while dispatch snaps the following pane
- confidence: sure

## A zero-width pane cannot absorb space during a full end-justified row's seam drag
- where: src/layout/strip/drag/travel.ts:30 (shareOut)
- scenario: Start with a 200px full end-justified strip whose first pane is 200px and whose second pane is 0px, a size a seam drag can store. Drag the seam 20px toward the start. Shrinking the first pane alone leaves the seam at 200px, so dispatch tries to transfer the freed width to the second pane. Its zero weight makes the transfer abort, leaving the seam at 200px instead of reopening the second pane to 20px.
- evidence: read
- severity: medium
- size: function
- cause: proportional transfer has no fallback for eligible recipients with zero extent
- confidence: sure

## A neighbor seam can be rendered even though a third pane's resize lock blocks it
- where: src/layout/strip/layout.ts:95 (layoutStrip)
- scenario: Make a 300px neighbor strip with three panes preferring 60px each, the last resize-locked. The first seam advertises the first two panes as affected and can be grabbed. Dragging 10px prepares widths of 70 and 50px. Once those become explicit, the third pane would fill the remaining 180px, so pinRest proposes storing its original 60px too. The host rejects the entire gesture. The handle should account for its dependency on the third pane's lock.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts, src/layout/strip/drag/dispatch.ts
- size: design
- cause: advertised resize dependencies exclude extra placement writes
- confidence: sure

## Hidden panes can get reveal handles entirely outside the viewport
- where: src/layout/strip/handles.ts:88 (revealHandles)
- scenario: In a 300px non-scrolling neighbor strip with overshoot hide, leave visible panes of 290 and 10px with four hidden panes between them. With zero gap, the reveal handles start at 292, 296, 300 and 304px. The last two are fully outside the clipped viewport, so they cannot be dragged open. The handles should share the visible space for that slot.
- evidence: read
- severity: low
- size: function
- cause: interior reveal handles advance by a fixed thickness without respecting the viewport edge
- confidence: sure

## A turned content-sized pane reserves its unrotated main-axis measurement
- where: src/layout/strip/extent.ts:43 (requestedAxis)
- scenario: In a vertical strip, measure a content-sized card at 100px wide by 40px high and turn it 90 degrees, without a preferred or fixed size. The card should reserve 100px along the row. The measurement supplies an explicit 40px height ahead of the rotated size from preferredAxis, so placedRect scales the card down to fit and siblings advance after 40px.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts, src/layout/strip/row.ts
- size: function
- cause: measured main-axis extents bypass rotated footprint sizing
- confidence: sure

## Resizing a neighbor pair can unexpectedly place a previously withheld pane
- where: src/layout/strip/drag/dispatch.ts:89 (dispatchStrip)
- scenario: In a 250px unplaced strip, give three panes preferred widths of 100, 100 and 80px and set neighbor resizing. The third pane is initially withheld. Move the first seam 10px right. Dispatch predicts a 110/90px pair against just the visible set. With those widths stored, the third pane's preferred size is ignored, so it passes capacity selection at zero cost and then renders at 50px. A neighbor drag that conserves the first pair's total should leave the third pane withheld.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts, src/layout/strip/row.ts
- size: design
- cause: resize prediction excludes withheld panes and ignores the effect of new pixel writes on their admission
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts
src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 13 findings, files read: 14 -->
