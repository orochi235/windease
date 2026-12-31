## A neighbor drag in a squeezed fill row erases an untouched pane's preferred pixel width when it is at its floor
- where: src/layout/strip/drag/stored.ts:87 (unsqueezed)
- scenario: In a 300px neighbor strip, give A, B and C stored widths of 200px, C a 100px minimum, and D `placement.fill: true`. They render at 100/100/100/0. Drag A/B right by 20px. The draft 120/80/200 makes C grow, so pinRest adds a 100px write for C. The only held pixel pane is at its floor, so unsqueezed declines and the fallback stores 120/80/100. Widening later leaves C at 100px. The README specifically promises that a seam between two sized panes in a squeezed fill row leaves the other panes' stored sizes alone. Storing 240/160 for A/B alone would render the requested result at 300px while keeping C's 200px request.
- evidence: read
- severity: medium
- size: function
- cause: squeeze scale inferred only from held panes above their floors
- confidence: sure

## StripConfig describes preferred-width panes as losing their sizing when a stored size is introduced
- where: src/layout/strip/config.ts:9 (StripConfig.fill)
- scenario: Give A a 100px preferred width, then add a sibling with a 100px stored width. The public option comment says the entire strip switches away from ordinary preferred sizes outside unplaced mode. In a 300px strip A still renders at 100px because requestedRowAxis calls unhintedAxis in the mixed row and that branch returns A's preferred width. The comment can lead callers to expect A to divide the remainder after the sibling arrives.
- evidence: read
- severity: low
- size: line
- cause: outdated sizing precedence documentation
- confidence: sure

## A leading fill pane's seam cannot grow it out of an overflowing scroll row
- where: src/layout/strip/drag/admission.ts:137 (seamPlan)
- scenario: In a 250px scrolling strip, place a fill pane with a 100px minimum before a fixed 200px sidebar. The fill pane renders at 100px and the row overflows by 50px. Drag the seam to x=120. A sidebar width of 130px would clear the overflow and leave 120px for the fill pane, but the seam has no rightward travel. The overflowing row fails the full-row check, so the scroll resize path tries to write a width to the fill pane. storedOf discards that write, leaving the sidebar at 200px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: design
- cause: writable-side routing requires a row that already fits exactly
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 3 findings, files read: 7 -->
