## A full end-aligned scrolling row advertises leftward seam travel that never happens

- where: src/layout/strip/drag/admission.ts:165 (redistributeResize)
- scenario: Two panes with stored widths of 100px fill a 200px strip with justify end and overflowMode scroll. The seam says it can move left. Drag it left by 20px and dispatch shrinks the first pane to 80px while holding the second at 100px. End alignment puts the freed 20px ahead of the first pane, leaving the seam at 100px. The second pane can absorb the 20px and let the seam move.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: scroll writes bypass redistribution at the end-aligned edge
- confidence: sure

## A centered resize can enlarge an earlier fill pane and leave the seam stationary

- where: src/layout/strip/drag/admission.ts:212 (redistributeResize)
- scenario: A 300px centered strip has a flexible first pane, a second pane with a stored width of 100px, and a third pane with a stored width and cap of 100px. All three render at 100px. Drag the seam after the second pane left by 20px. The draft gives the freed space to the first pane, so the code sees a full row and skips its centered travel correction. Redistribution also gives that space to the first pane because the third is capped. The widths become 120px, 80px, and 100px, leaving the seam at 200px. Holding the first and third panes at 100px and reducing the second to 60px would move the seam to 180px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: the spread decision lets panes before the seam absorb the slack
- confidence: sure

## A capped sibling turns a proportional neighbor resize into a fixed-pixel pane

- where: src/layout/strip/drag/stored.ts:92 (toStored)
- scenario: A 400px strip uses neighbor resize. Its first pane stores 100px, and the next three each have share 1, with the third pane capped at 50px. They render at 100px, 125px, 50px, and 125px. Drag the first seam right by 20px. A second-pane share of 0.84 would give the requested widths of 120px, 105px, 50px, and 125px. The repair instead counts the capped pane's full weight in its normalization, tries a share of 1.2, and falls back to storing 105px. The immediate layout is correct, but the second pane no longer grows when the strip widens.
- evidence: read
- severity: medium
- size: function
- cause: share normalization includes a sibling whose cap already binds
- confidence: sure

## An end-aligned scrolling seam keeps shrinking its pane after the seam stops moving

- where: src/layout/strip/drag/dispatch.ts:119 (dispatchStrip)
- scenario: Two panes with stored widths of 200px overflow a 300px strip with justify end and overflowMode scroll. Drag the seam left by 150px in one move. The dispatch computes travel from the original overflowing row, shrinks the first pane to 50px, and leaves the second at 200px. After the first 100px of shrink the row fits, so the last 50px only adds space before the first pane and the seam lands at 100px instead of the requested 50px. The dispatch needs to account for the transition to trailing-edge anchoring within that event.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts, src/layout/strip/bounds.ts
- size: function
- cause: resize mode is chosen from the starting free space alone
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
