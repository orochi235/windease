## An uncapped pane cannot grow once a scrolling row overflows
- where: src/layout/strip/bounds.ts:25 (resizeCeiling)
- scenario: In a 300px scroll strip with two explicit 200px panes and no max hints, dragging the first pane's seam 20px right writes nothing and the seam reports atMax. Scroll layout has room to extend the content to 420px and the first pane should be able to grow to 220px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: viewport-based ceiling on unconstrained scroll panes
- confidence: sure

## Extent admission can withhold a proportional pane using a hint that layout ignores
- where: src/layout/strip/placed.ts:49 (placedOf)
- scenario: In a 300px strip with overflowMode unplaced, put a 200px fixed pane before a pane with share 1 and preferred width 160px. The second pane is withheld because the admission pass asks for 160px. If admitted, the row solver would ignore that hint and give the shared pane the remaining 100px.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: admission ignores share precedence
- confidence: sure

## Stepping can add overflow by rounding two explicitly minimized panes up
- where: src/layout/strip/step.ts:66 (stepped)
- scenario: Two palettes with stored widths 16px and min widths 100px fit a 32px strip exactly. With step 10 both round to 20px and both are excluded from remainder correction, so the row overflows by 8px despite the stored slivers fitting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded undersized panes excluded from remainder correction
- confidence: sure

## A capped bystander makes neighbor resize replace proportional sizes with pixels
- where: src/layout/strip/drag/stored.ts:92 (toStored)
- scenario: Four panes with share 1 in a 400px row render at 120/120/120/40 when the last pane is capped at 40px. Dragging the first neighbor seam 20px right writes 140px and 100px as fixed sizes. The repair computes weights using the capped pane's full weight, so it fails to reproduce 140/100 and falls back to pixels. On a wider viewport the two edited panes stay fixed instead of remaining proportional.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: share repair counts capped panes at their uncapped weight
- confidence: sure

## A scroll seam shrinks its sibling only when a single drag event crosses the viewport limit
- where: src/layout/strip/drag/dispatch.ts:153 (dispatchStrip)
- scenario: Start with two 100px panes in a 300px scroll strip, with a 500px maximum on A. One +150px drag of the first seam yields 250/50 and no overflow. Sending +100px and then +50px yields 250/100 and 50px overflow. Scroll mode can keep B at its requested 100px in both cases.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redistribution selected from pre-drag slack
- confidence: sure

## Full end alignment suppresses a seam that can resize around a locked pane
- where: src/layout/strip/layout.ts:99 (layoutStrip)
- scenario: Three 100px panes fill a 300px end-aligned row and B has lock.resize. The A/B seam's leftward branch can move 20px by shrinking A and growing C, since fullEndFloor and shareOut skip B. The host suppresses the entire seam because affects always includes B for a full end-aligned row.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: direction-dependent resize targets advertised as unconditional
- confidence: sure

## A saturated seam redistributes widths on its left without moving
- where: src/layout/strip/drag/travel.ts:53 (shareOut)
- scenario: Three explicit 100px panes fill a 300px start-aligned strip. C has a 100px minimum. The seam after B advertises an upper bound of 200px for B. Dragging it 30px right shrinks A to 70px and grows B to 130px, so the seam remains at x=200px. The seam should clamp once the panes on its right cannot give any more width.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: resize budget includes panes on the wrong side of the seam
- confidence: sure

## A hidden pane's reveal handle disappears when its slot precedes a sticky pane
- where: src/layout/strip/handles.ts:79 (revealHandles)
- scenario: In a scroll strip with neighbor resizing and overshoot hide, hide the leading sidebar while the next pane has sticky true. The reveal handle is laid out at that pane's new start, directly under its frozen rectangle. The React binding clips the handle to zero and omits it, even at scroll offset zero. The sidebar should retain a reachable reveal handle.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: reveal slot geometry ignores frozen coverage
- confidence: sure

## A neighbor drag can move an overlapping seam farther than the pointer
- where: src/layout/strip/drag/dispatch.ts:71 (dispatchStrip)
- scenario: Three 160px cards in a 300px overlap strip with neighbor resizing and the default peek put the second seam at x=230px. Dragging it 80px left writes 80px to B and 240px to C. The overlap solver shifts B's start from x=70px to x=36px, so the seam lands at x=116px instead of x=150px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts, src/layout/strip/layout.ts
- size: function
- cause: neighbor resize assumes preceding gaps stay fixed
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
