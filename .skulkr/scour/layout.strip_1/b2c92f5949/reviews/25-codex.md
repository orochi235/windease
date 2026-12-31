## A stepped gutter stops early when multiple siblings have fixed off-step bounds
- where: src/layout/strip/bounds.ts:36 (reachAfter)
- scenario: In a 310px strip with step 10 and explicit widths [100, 55, 55, 100], give the middle panes min and max widths of 55px. The first pane can grow to 200px by taking the last pane to zero and keeping both middle panes at 55px. The ceiling instead counts the middle panes as 115px together, caps the first pane at 195px, and the step limits the gutter to 190px.
- evidence: read
- severity: medium
- size: function
- cause: fixed off-step panes counted as sharing one remainder
- confidence: sure

## The fill option describes preferred sizes that the row still honors as discarded
- where: src/layout/strip/config.ts:8 (StripConfig)
- scenario: In a 300px strip with fill enabled, give one pane a stored width of 100px, another an ordinary preferred width of 80px, and a third neither. The comment says the stored size switches the row away from ordinary preferred sizes. The second pane still gets 80px through unhintedAxis and the third gets 120px.
- evidence: read
- severity: low
- size: line
- cause: outdated sizing description
- confidence: sure

## A leading fill pane has an immovable gutter in scroll and overlap modes
- where: src/layout/strip/drag/admission.ts:263 (redistributeResize)
- scenario: Put a fill pane before a 100px fixed pane in a 300px scroll strip with default resize mode and drag their gutter 20px right. The gutter should move from 200px to 220px by reducing the fixed pane to 80px, as documented for a seam beside a fill pane. The scroll branch proposes changing only the fill pane, which placementWrites discards. The overlap dispatch takes the same path in effect and produces no movement either.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: direct resize paths target an unwritable fill pane
- confidence: sure

## A capped sibling and a locked fill pane can block a valid smaller resize
- where: src/layout/strip/drag/admission.ts:251 (redistributeResize)
- scenario: In a 300px default strip, A and B store 100px widths, B has a maximum of 120px, and C fills the remaining 100px with lock.resize. Drag A's gutter left by 10px. A can shrink to 90px and B can grow to 110px while C stays at 100px. Instead the shrink limit probes A at zero, B absorbs only 20px, and C grows. The locked-fill guard in reach.ts rejects the probe, so the gutter reports no leftward travel and refuses the valid 10px drag.
- evidence: read
- severity: medium
- fix: src/layout/strip/reach.ts
- size: function
- cause: endpoint probe exceeds unlocked absorption
- confidence: sure

## Neighbor mode resizes an unrelated fill pane
- where: src/layout/strip/drag/stored.ts:300 (pinRest)
- scenario: Use neighbor mode in a 300px strip with A fixed at 100px and both B and C marked fill. Both initially render at 100px. Drag the A–B seam right by 20px. A grows to 120px and both fill panes shrink to 90px because the proposed write to B is discarded and pinRest skips C. Neighbor mode promises to trade width within the pair and hold C, so this move should be limited if C cannot be held.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: unchecked fill redistribution outside the pair
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 5 findings, files read: 7 -->
