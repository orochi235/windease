## A full end-aligned overlap row cannot resize left from its seam
- where: src/layout/strip/drag/dispatch.ts:100 (dispatchStrip)
- scenario: Set `justify: 'end'` and `overflowMode: 'overlap'` on a 200px strip with two 100px panes. The seam advertises leftward travel, but a 20px left drag falls through to trailingResize, whose available growth for the second pane is zero. The existing regression at src/layout/strip.resize-regressions.test.ts:375 expects the widths to trade to 80px and 120px.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: overlap mode skips the end-aligned width trade even when nothing overlaps
- confidence: sure

## A scroll seam can turn a proportional pane into a fixed-width pane
- where: src/layout/strip/drag/stored.ts:95 (toStored)
- scenario: In a 400px scroll strip, put a pane with `share: 0.25` before a pane with no size or share. Their widths are 100px and 300px. Move the seam right 120px. Trying a share of 0.55 for the first pane triggers the mean-share rule, so both render at 200px. The repair finds no authored share on the second pane and falls back to a fixed 220px on the first. Now changing the container width to 800px leaves the first pane at 220px. Writing shares of 0.55 and 0.45 would preserve both the dragged widths and their proportions on resize.
- evidence: read
- severity: medium
- size: function
- cause: share repair only considers panes with authored weights
- confidence: sure

## Admission snaps end-aligned seam travel to the wrong step grid
- where: src/layout/strip/drag/admission.ts:69 (admittedTarget)
- scenario: In a 205px end-aligned unplaced strip with gap -20px, step 10px, and pane widths 105px and 120px, the first pane can shrink to 20px before the second starts before the row's leading edge. That reachable width is 85px of leftward travel. The admission search tests multiples of 10px of travel, so it gives up at 80px and advertises a 25px endpoint. Home requests those 80px, which the drag then snaps back to 75px of travel and a 30px width.
- evidence: read
- severity: medium
- size: function
- cause: admission quantizes travel even when the pane width is the stepped quantity
- confidence: sure

## A segmented end-aligned drag ends at the full-row boundary
- where: src/layout/strip/drag/dispatch.ts:100 (dispatchStrip)
- scenario: Drag a React strip seam left in a 300px end-aligned scroll row with two 100px panes. A single 150px movement can grow the right pane into the slack and then trade width from the left pane. If the mouse delivers the first 100px in one or more movements, the row reaches 100px/200px and the next layout changes the seam's affected panes from right only to both. AffordanceHandle cancels the press when that list changes, so the remaining 50px is lost. A right drag beginning in a full row can likewise lose capture as soon as it creates slack.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: the gesture's participant identity changes with the row's free space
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
