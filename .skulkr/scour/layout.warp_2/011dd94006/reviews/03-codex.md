## Warp attaches ordinary enclosing channels to the child's pane
- where: src/layout/warp/map-result.ts:230 (mapResult)
- scenario: A custom strategy publishes a pane at y=0..100 and an independent header at y=0..20 containing a button whose channel declares enclosing: 'headerX'. With tilt enabled, the header and button move in the pane's 100px-deep frame instead of the header being projected at its own 20px near edge. The README gives separate ways to declare channel-to-channel enclosure and pane attachment.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts
- size: function
- cause: channel references treated as pane attachments
- confidence: sure

## A swelled desktop edge loses the pointer offset during a single-axis resize
- where: src/layout/warp/swell.ts:252 (swell INVERT_PANE_EDGE)
- scenario: With a fixed layout pointer at x=0, reach 100 and gain 2, a desktop pane's east edge at table x=100 draws at x=150. With a wide resize handle, grab it at drawn x=139.5 and drag left 60px. The edge should reach x=90 to preserve the 10.5px press offset. The corner-only inverse skips the east handle, so the fallback subtracts the inverses of x=79.5 and x=139.5, moves the table edge to about x=54.76, and draws it near x=94.53.
- evidence: read
- severity: medium
- fix: src/layout/warp/swell.ts
- size: function
- cause: nonlinear inverse applied at the pointer instead of the resize edge
- confidence: sure

## Strong tilt loses the grab point when a tall floating pane leaves a fill target
- where: src/layout/warp/tilt.ts:199 (tilt INVERT_FLOAT_GRAB)
- scenario: Use tilt 10 with the default horizon in a 400px-high viewport. A 360px-high floating pane grabbed at its top edge can rest at table y=20, where the top draws at about y=46.67. Dragging out of a snap-to-fill target to that screen y takes unproject's identity branch because 46.67 + 360 exceeds 400. Floating then clamps the computed origin to y=40, where the top draws at y=40 and misses the pointer. The usable projected branch has been discarded even though the pane fits at y=20.
- evidence: read
- severity: low
- fix: src/layout/warp/tilt.ts
- size: function
- cause: point inverse assumes a monotonic projection for a tall pane grab
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
