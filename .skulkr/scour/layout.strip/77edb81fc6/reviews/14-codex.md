## An overlapping seam can arm a destructive overshoot before the pointer travels the configured threshold
- where: src/layout/strip/layout.ts:84 (layoutStrip seamData)
- scenario: Set overlap, neighbor resize, destroy overshoot and a 24px threshold on a 300px strip with three 160px panes. Give the middle pane a 100px minimum. Its trailing seam starts at x=230. At the floor the last pane is 220px and the middle pane starts at x=56, so the seam ends at x=156 and its travel is 74px. A single 85px leftward pointer move is only 11px past that endpoint, but the bounds report 60px of travel and the gesture counts 25px of overshoot, arming destruction.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: pointer overshoot uses pane extent bounds on an overlapping seam
- confidence: sure

## A resize seam stops at the viewport edge when the following pane is locked
- where: src/layout/strip/bounds.ts:25 (resizeCeiling)
- scenario: Use overlap mode on a 220px strip with two 100px pixel panes and lock the second pane against resizing. Drag the first seam right. A grows to 120px and stops, with bounds reporting that it is at its maximum. A has no maximum hint, and at 140px it would leave B's size and position intact at x=120, overlapping the first pane by 20px while keeping 120px of A visible. The layout supports the resulting geometry when that same width is set directly.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: overlap resize ceiling reserves sibling widths as if overlap were disabled
- confidence: sure

## The configured default item width disappears when a sibling stores pixels
- where: src/layout/strip/row.ts:77 (resolveRow)
- scenario: Give a 500px toolbar defaultItemSize 80 and leave fill false. A hintless child gets 80px until a sibling is assigned a stored width of 100px. It then takes 400px, although it still has no preferred width and the documented default still applies. A saved pixel width therefore changes the default applied to other children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a row-wide pixel override disables the per-pane fallback
- confidence: sure

## A seam can destroy a pane that admission rules keep above its floor
- where: src/layout/strip/layout.ts:103 (layoutStrip seamData)
- scenario: In a 300px unplaced-mode strip with neighbor resize and destroy overshoot, put 100px, 250px and 100px panes in order. The middle pane is withheld. Give the first pane a 20px floor. Drag the seam left 110px in one pointer move. Dispatch stops the first pane just above 50px because shrinking it to 50px would admit the withheld pane and displace its neighbor. The affordance still reports 80px of travel to the floor, so the gesture counts 30px of overshoot and arms destruction despite the first pane never reaching its floor.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: bury eligibility ignores the admission clamp
- confidence: sure

## A zoomed rotating pane changes shape at exactly a quarter turn
- where: src/layout/strip/shape.ts:85 (zoomedStripRect)
- scenario: Zoom a square pane with a 100px by 100px preferred size in a 400px by 200px strip. At 89° its drawn box is about 197px square. At 90° it switches to a 200px by 400px drawn box, then returns to about 197px square at 91°. The same pane animated through those angles should keep its aspect and scale continuously as it turns.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the quarter-turn branch bypasses the intrinsic drawing box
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

<!-- done: 5 findings, files read: 14 -->
