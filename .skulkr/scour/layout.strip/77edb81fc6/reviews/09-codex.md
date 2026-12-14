## A neighbor drag can evict the pane on the other side of the seam
- where: src/layout/strip/drag/dispatch.ts:77 (dispatchStrip)
- scenario: In a 300px strip with `overflowMode: 'unplaced'` and `resizeMode: 'neighbor'`, panes A, B and C request 100px, 250px and 100px in that order. A and C fit, so the seam pairs them. Drag it left by 50px and dispatch writes A=50 and C=150. The next layout admits B after A and withholds C, so the pane the user was enlarging disappears mid-drag instead of the pair trading width.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: design
- cause: drag simulates new widths against the old admitted subset
- confidence: sure

## A scroll strip blocks growth of an uncapped pane at the viewport width
- where: src/layout/strip/bounds.ts:24 (resizeCeiling)
- scenario: In a 200px scroll strip with fixed panes of 250px and 100px, scroll to the first seam and drag it right. With no `maxSize`, its ceiling is the current 250px and the seam stalls. Give the same pane a 500px maximum and the drag can widen it. The scroll mode can accommodate either width and the optional ceiling should only restrict growth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing pane maximum replaced with the viewport budget
- confidence: sure

## Crossing the viewport edge with a seam shrinks siblings even in scroll and overlap modes
- where: src/layout/strip/drag/dispatch.ts:153 (dispatchStrip)
- scenario: In a 250px strip with two fixed 100px panes and `overflowMode: 'scroll'`, drag the first seam 80px right in one move. Dispatch sets the widths to 180px and 70px, so the second pane shrinks and there is no scroll overflow. The strip should keep the second pane at 100px and report 30px of overflow. With `overflowMode: 'overlap'` the same write prevents the panes from overlapping as they would at those requested widths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: free-space drag path always takes excess growth from siblings
- confidence: sure

## A neighbor seam moves twice as far as the pointer when its overlap floor changes
- where: src/layout/strip/drag/dispatch.ts:71 (dispatchStrip)
- scenario: Use a 160px strip with `resizeMode: 'neighbor'`, `overflowMode: 'overlap'`, the default 24px peek, and fixed widths of 100px, 30px and 100px. The second pane starts at x=36 and its seam is at x=66. Drag that seam 10px right. The second and third widths become 40px and 90px, and the overlap floor moves the second pane's start to x=46. Its seam lands at x=86, 20px from its starting point instead of 10px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: neighbor resize treats width change as seam travel before recalculating overlap
- confidence: sure

## A neighbor resize converts responsive shares to fixed pixels when a fourth pane is capped
- where: src/layout/strip/drag/stored.ts:91 (toStored)
- scenario: Four panes have equal 0.25 shares in a 400px strip and the last is capped at 40px. The initial widths are 120, 120, 120 and 40px. Drag the first neighbor seam 20px right. The repair assumes both untouched weights participate in the same normalization, then falls back to fixed 140px and 100px writes for the resized pair. Shares of 7/24 and 5/24 would give exactly those widths with the other weights unchanged, and would keep both resized panes responsive when the viewport changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: share-weight repair counts a capped pane as consuming its proportional allocation
- confidence: sure

## Stepping can leave a full row short when every pane is an intentional sliver
- where: src/layout/strip/step.ts:66 (stepped)
- scenario: Two palette panes are deliberately stored at 14px below their 18px resize floors, in a 28px strip with a 10px step. Each rounds down to 10px and both are excluded from remainder adjustment. The full row loses 8px even though the explicit widths could be preserved below their floors, contrary to the documented conservation of extent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: under-floor widths are rounded but excluded from remainder recovery
- confidence: sure

## A full strip can resize two panes while leaving the dragged seam stationary
- where: src/layout/strip/drag/dispatch.ts:173 (dispatchStrip)
- scenario: In a 300px default strip with three fixed 100px panes, give C a 100px minimum and drag the B–C seam 20px right. Dispatch writes A=80px and B=120px because C cannot donate space. The B–C seam stays at x=200 and the A–B seam moves instead. If the dragged seam cannot travel farther, the drag should stall without moving the other seam.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: donors before the dragged seam cancel its requested movement
- confidence: sure

## A sticky fill pane hides the reveal handle for a trailing pane
- where: src/layout/strip/handles.ts:85 (revealHandles)
- scenario: In a 200px scroll strip with fill, neighbor resizing and `overshoot: 'hide'`, put a sticky fill pane first and a 100px preferred-width pane second. Hide the second pane by pushing the seam right. The sticky pane fills the strip and the trailing reveal handle is assigned x=196–200, entirely inside its frozen band. The React affordance layer clips the handle to zero and omits it, so the pane cannot be reopened by the seam gesture.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: trailing reveal placement ignores coverage by a sticky pane
- confidence: sure

## A rotated pane snaps to its full allocation when it finishes turning upright
- where: src/layout/strip/shape.ts:70 (placedRect)
- scenario: An x-strip card has a 200px fixed slot, a 100×50px preferred drawing box and `crossAlign: 'center'` in a 100px-tall strip. Just before a turn animation reaches 0°, the card draws centered at about 100px wide. At 0°, `crossOf` retains the upright shape, but `placedRect` drops the drawing box, so the React adapter stretches the card to the full 200px slot. The animation should finish with the upright 100px drawing box still centered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drawing geometry is discarded at an exact full rotation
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

<!-- done: 9 findings, files read: 14 -->
