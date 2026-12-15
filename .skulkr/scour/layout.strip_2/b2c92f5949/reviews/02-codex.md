## A redistribute seam advertises travel that would replace a visible pane
- where: src/layout/strip/layout.ts:84 (layoutStrip / seamData)
- scenario: In a 300px strip with overflowMode 'unplaced' and fixed widths A=100, B=250, C=100, the visible row is A/C. The seam after A advertises valueMin=0. Pressing Home requests that endpoint, but dispatch stops with A just above 50px because shrinking A to 50px admits B and displaces C. The separator should advertise the endpoint its drag and keyboard actions can reach.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/admission.ts
- size: design
- cause: Only neighbor bounds account for admission changes.
- confidence: sure

## An end-aligned overlap strip cannot resize left from an exactly full row
- where: src/layout/strip/layout.ts:101 (layoutStrip / seamData)
- scenario: Set justify 'end' and overflowMode 'overlap' in a 200px strip with two fixed 100px panes. The seam at x=100 advertises valueMin=0 as if the right pane could absorb the left pane's width. A 20px leftward drag leaves both panes at 100px. Dispatch's overlap solver tests shrinking the left pane alone, which end alignment offsets by moving its start right, so it predicts zero travel. The seam should move to x=80 by trading 20px into the right pane, as the full end-aligned bounds promise.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: Full end-aligned bounds assume redistribution while overlap travel holds the trailing pane fixed.
- confidence: sure

## Step rounding can exceed the pane's effective maximum
- where: src/layout/strip/step.ts:47 (snapAxis)
- scenario: In a 200px fill row, give pane A a 100px minimum and a 75px maximum and leave pane B unconstrained. The size solver resolves the conflicting hints in favor of the maximum and assigns widths 75px and 125px. With step 10, A rounds up to 80px because the below-minimum branch only checks the minimum. B absorbs the rounding drift and A stays 5px above its maximum.
- evidence: read
- severity: low
- fix: src/layout/strip/step.test.ts
- size: line
- cause: Below-floor rounding skips the maximum.
- confidence: sure

## A turned pane jumps to its reserved width at the upright frame
- where: src/layout/strip/shape.ts:77 (placedRect)
- scenario: Give a card a 100×50px preferred box and a 200px fixed main-axis extent in a horizontal strip with crossAlign 'center'. As store.turnTo animates from a small angle to 0°, the adapter draws the card at 100px wide until the exact upright frame. Then placedRect drops the drawn box and the adapter renders the full 200px width. The declared turn still supplies the 50px cross shape at 0°, so the card doubles in width at the end of a rotation.
- evidence: read
- severity: medium
- fix: src/layout/strip.turn.test.ts
- size: function
- cause: Cross sizing recognizes upright turns while drawn sizing drops them.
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

<!-- done: 4 findings, files read: 8 -->
