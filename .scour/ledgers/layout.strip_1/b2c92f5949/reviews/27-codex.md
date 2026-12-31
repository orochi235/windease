## A seam between the only two sized panes loses their unsqueezed widths
- where: src/layout/strip/drag/stored.ts:90 (unsqueezed)
- scenario: In a 400px neighbor strip, give the first two panes 300px each in placement.size and the third pane fill: true with a 100px minimum. The two sized panes render at 150px each. Drag their seam 30px left and then widen the strip to 700px. The drag stores 120px and 180px, throwing away the original 600px sized-pane budget. The sized panes should store 240px and 360px at the original squeeze scale, leaving the fill pane 100px at the wider width as documented for a seam between sized panes in a squeezed fill row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: squeeze scale inferred only from untouched pinned panes
- confidence: sure

## An end-aligned seam stalls when its following pane fits inside a negative gap
- where: src/layout/strip/drag/dispatch.ts:132 (proposeStrip)
- scenario: In a 300px strip with justify: 'end', gap: -80, and fixed widths 200px and 40px, the first pane ends at x=300 and the second ends at x=260. Drag the seam 20px left. The proposal adds only 20px to the second pane, leaving the first edge at x=300, so dispatch discards the write. Growing the second pane to 100px puts the seam at x=280 and keeps the occupied row anchored to the right edge. Small pointer moves and arrow presses stall even though Home can move the seam.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: assumes each pixel of following-pane growth moves the occupied trailing edge
- confidence: sure

## A stepped resize can grow a pane that is supposed to give up space
- where: src/layout/strip/drag/travel.ts:55 (shareOut)
- scenario: In an 864px default strip with step: 10 and stored widths 100px, 754px and 10px, those are also the rendered widths because the middle pane retains its rounding remainder. Drag the first seam 10px right. The last two panes are asked to shrink proportionally to about 744.13px and 9.87px. Rounding yields 740px and 10px, and the recipient-only rounding pass gives the full 4px remainder to the last pane. The committed widths are 110px, 740px and 14px. The last pane should give up space or hold its width, as it can with widths of 110px, 744px and 10px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recipient rounding ignores each pane's starting extent when assigning the remainder
- confidence: sure

## A stepped seam ignores capacity split across capped panes
- where: src/layout/strip/bounds.ts:42 (reachAfter)
- scenario: Use a full 300px end-aligned strip with step: 10, three 100px pixel panes, and 106px maxima on the second and third. Drag the first seam 10px left. The bound credits only 6px of growth across both followers, so the first pane cannot reach its next whole step and the seam stalls. The layout's rounding code can assign the 10px remainder across both capped panes, for example rendering 90px, 104px and 106px while keeping the row full.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: bound counts one fractional recipient while layout can split the remainder
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 4 findings, files read: 7 -->
