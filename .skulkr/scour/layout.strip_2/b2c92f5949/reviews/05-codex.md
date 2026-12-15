## Unplaced overflow charges a shared pane for a preferred size it will not use
- where: src/layout/strip/placed.ts:49 (placedOf)
- scenario: In a 300px strip with fill enabled and unplaced overflow, put a 200px fixed pane first and a pane with share: 1 and preferredSize.w: 160 second. Admission charges the second pane 160px and withholds it. The row solver ignores that preference and would give the shared pane the remaining 100px.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: admission counts a hint that share-based allocation supersedes
- confidence: sure

## Unplaced redistribute seams advertise a minimum the drag cannot reach
- where: src/layout/strip/layout.ts:84 (layoutStrip, seamData)
- scenario: In a 250px strip with unplaced overflow and three fixed 100px panes, the first seam advertises a minimum of 0. Home requests a 100px shrink, but dispatch stops the first pane just above 50px because any further shrink admits the third pane. The separator reports a minimum that its own Home key and drag cannot reach.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: admission limits only neighbor bounds at layout time
- confidence: sure

## Returning a turned pane upright abruptly drops its intrinsic drawn dimensions
- where: src/layout/strip/shape.ts:76 (placedRect)
- scenario: Animate a card with preferredSize 100×50 back to 0 degrees in a 300px-tall horizontal strip using the default cross alignment. Just before the end, its turn metadata draws a card about 100×50 centered vertically in the reserved rect. At exactly 0 degrees, placedRect returns the stretched rect without drawn dimensions, so the card jumps to 100×300 on the final frame.
- evidence: read
- severity: medium
- size: function
- cause: upright shape is used for reservation but dropped from drawing
- confidence: sure

## Step rounding can grow a pane past its maximum
- where: src/layout/strip/step.ts:47 (snapAxis)
- scenario: In a 200px strip with step: 10, a pane storing 110px with a 120px minimum and a 95px cap resolves to 95px alongside a second pane storing 105px. The first pane takes the under-floor snapping path and rounds to 100px, ignoring its cap. The second pane absorbs the rounding drift, so the first still renders 5px over its maximum.
- evidence: read
- severity: low
- size: line
- cause: under-floor snapping skips the maximum
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 4 findings, files read: 8 -->
