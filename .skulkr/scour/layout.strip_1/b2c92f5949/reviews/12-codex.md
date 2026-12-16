## Home advertises leftward travel that a full end-aligned scroll seam cannot make
- where: src/layout/strip/drag/admission.ts:166 (redistributeResize)
- scenario: A 200px horizontal strip has two 100px pixel panes, `justify: 'end'`, and `overflowMode: 'scroll'`. The first seam advertises 100px of travel to the left because the second pane can grow. Press Home. The scroll branch writes the first pane to 0 and holds the second at 100. End alignment puts the first pane at x=100, so the seam remains at x=100 while the first pane disappears. The following pane should absorb the released width so the seam reaches x=0.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: scroll writes bypass the size transfer required by full end alignment
- confidence: sure

## Neighbor mode reports only two placement writes even when it writes other panes
- where: src/layout/strip/config.ts:32 (StripConfig.resizeMode)
- scenario: In a 400px strip holding three 100px preferred-size panes, set `resizeMode: 'neighbor'` and drag the first seam 10px right. Once the first two panes store 110px and 90px, the third would fill the remaining 200px. The strategy also proposes a 100px placement size for the third pane. A host following the two-write contract can omit that pane's placement update and get a layout change beyond the resized pair.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/admission.ts
- size: line
- cause: public config documentation omits sibling hold proposals
- confidence: sure

## Adding a maximum width can make an overlapping pane grow farther
- where: src/layout/strip/bounds.ts:17 (resizeCeiling)
- scenario: In a 300px horizontal overlap strip with two 100px pixel panes and the default start alignment, drag the first seam 350px to the right. With no width cap, the pane grows to 300px. Give that same pane a 500px max and repeat. It now grows to 450px, past the viewport limit that applied to the uncapped pane, and the seam follows it offscreen. The width cap should only narrow the resize range.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: a finite item max replaces the overlap viewport ceiling
- confidence: sure

## A pointer drag snaps past a closer off-step position in ordinary redistribute mode
- where: src/layout/strip/drag/dispatch.ts:129 (dispatchStrip)
- scenario: Set `step: 10` on a start-aligned 205px strip with fixed panes of 105px and 100px. The layout retains the first pane's 105px remainder. Drag its seam from x=105 to x=106. The dispatch path rounds the width to 110px and commits, even though holding x=105 is four times closer to the pointer. The centered and overlap branches check the rendered current position before committing a step.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the ordinary redistribute path omits the current extent from snap candidates
- confidence: sure

## Resizing two proportional panes converts them to pixels when a third pane is capped
- where: src/layout/strip/drag/stored.ts:92 (toStored)
- scenario: Four panes each have `placement.share: 0.5` in a 400px neighbor-mode strip. The third pane has a 40px ceiling, so the row renders 120, 120, 40, 120. Drag the first seam right by 20px. The share repair counts the capped pane as though its full weight still competes for space. Both written shares miss their target and fall back to fixed pixels, so widening the viewport later no longer scales those panes. Shares of 7/12 and 5/12 produce 140 and 100 at the current width while keeping both panes proportional.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: share normalization repair treats capped unwritten panes as unconstrained weights
- confidence: sure

## The fill option promises to reserve preferred widths in mixed rows
- where: src/layout/strip/config.ts:6 (StripConfig.fill)
- scenario: In a 400px strip with `fill: true`, set the first pane's placement width to 100px, give the second pane a 100px preferred width, and leave the third pane hintless. The documented rule gives the remaining 200px to the hintless pane. The row actually renders 100, 150, 150 because the first pane's stored size switches the entire row away from ordinary preferred-width hints.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the option description omits the row-wide preferred-size fallback
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 6 findings, files read: 7 -->
