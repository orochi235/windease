## Redistribute seams advertise endpoints that would admit a withheld pane
- where: src/layout/strip/layout.ts:88 (layoutStrip)
- scenario: In a 300px strip with `overflowMode: 'unplaced'`, put three panes with stored widths 100, 100, and 120. The third is withheld and the first seam advertises a minimum of 0px. Pressing Home cannot reach that minimum because dispatch stops just above 80px to keep the third pane withheld. The reported endpoint and the drag should use the same admission limit, as they do in neighbor mode.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/admission.ts
- size: function
- cause: redistribute bounds omit the drag's admission check
- confidence: sure

## A pane snaps to a different drawn size when an animated turn reaches upright
- where: src/layout/strip/shape.ts:75 (placedRect), src/layout/strip/shape.ts:86 (zoomedStripRect)
- scenario: Animate a pane with a 100×50 preferred size from 15° to 0° in a 300px-tall strip with default cross alignment. Just before 0° the adapter draws a centered pane near 100×50. At 0° the rotation metadata disappears and the adapter draws the reserved 100×300 rect. In a 300×300 zoom the same branch change jumps from roughly 300×150 to 300×300. Finishing the turn should preserve the limiting drawn geometry.
- evidence: read
- severity: medium
- size: function
- cause: upright angles bypass the intrinsic drawn-box calculation
- confidence: sure

## A full end-aligned seam in overlap mode advertises a leftward resize that stalls
- where: src/layout/strip/layout.ts:98 (layoutStrip)
- scenario: Lay out two 100px panes in a 200px strip with `justify: 'end'` and `overflowMode: 'overlap'`. The seam at 100px advertises a minimum of 0px. A left drag or Home leaves both widths unchanged because overlap dispatch tries to shrink the first pane while holding the second at 100px. End alignment moves the first pane's leading edge and leaves the seam at 100px for every candidate. The full-row resize needs to give the removed width to the trailing pane to reach the advertised endpoint.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: overlap dispatch bypasses the full end-aligned resize behavior
- confidence: sure

## An overlap seam can arm a bury while the target pane is still above its floor
- where: src/layout/strip/layout.ts:110 (layoutStrip)
- scenario: In a 200px overlap strip with neighbor resizing and `overshoot: 'hide'`, use widths 100, 150, and 50, with a 25px minimum on the last pane. The seam after the middle pane is at x=200 both now and when the middle pane is widened to 175px at the last pane's floor. The bounds report `atMax` from that flat segment while bury metadata still names the last pane. Rightward travel cannot shrink it on that segment, yet it counts immediately as overshoot and can hide the pane at its original 50px width.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: position clamp and pane-floor eligibility diverge on a flat travel segment
- confidence: sure

## A negative strip gap can put a pane beyond the leading edge without reporting overflow
- where: src/layout/strip/layout.ts:195 (layoutStrip)
- scenario: Use the documented negative gap for static overlap. With stored widths of 24px and 100px, a gap of -32px, and a 200px viewport, the second pane starts at x=-8. The result omits overflow because the rightmost edge fits, so a scroll host never gets the leading margin it needs to expose the clipped 8px. The result should report `overflow.left: 8`, or `overflow.top` for the equivalent vertical strip.
- evidence: read
- severity: medium
- size: function
- cause: overflow only measures trailing edges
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

<!-- done: 5 findings, files read: 8 -->
