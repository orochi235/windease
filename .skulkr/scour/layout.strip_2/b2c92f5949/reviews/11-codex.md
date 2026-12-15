## Two overlap seams can occupy the same pointer target
- where: src/layout/strip/layout.ts:144 (layoutStrip)
- scenario: Lay out three fixed-width panes of 150px, 74px and 100px in a 200px horizontal strip with overflowMode 'overlap' and default peek. The starts are 0, 76 and 100, so the first two panes both end at 150. Both resize handles occupy x=148 through 152 at the same depth, and pointer input can reach only the one painted last. Each seam needs its own reachable target.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: overlapping handles anchored to coincident trailing edges
- confidence: sure

## Focus succession can select a pane whose rendered width is zero
- where: src/layout/strip/strategy.ts:59 (shownChildren)
- scenario: In a horizontal strip with three focusable 100px panes A, B and C, drag the B–C neighbor seam 100px left to store a width of 0 for B. Hide focused A. The successor query includes B because it has no collapse-policy extent, so focus goes to the invisible B instead of the 200px-wide C.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: function
- cause: visibility inferred from collapse policy alone
- confidence: sure

## Reveal handles can cover the entire pointer target of a live seam
- where: src/layout/strip/handles.ts:120 (revealHandles)
- scenario: In a full 106px strip with visible panes A and B at 100px and 6px, put one hidden pane between them and another after B. Enable neighbor resizing and overshoot 'hide'. Packing places the reveal handles at x=94–98 and x=102–106, pointing toward each other. The default 4px one-sided hit padding expands them to x=94–102 and x=98–106. Both are rendered after the live seam, whose entire padded target is x=94–106, so a pointer cannot grab the seam.
- evidence: read
- severity: medium
- fix: src/layout/strip/handles.ts, src/react/affordances.tsx
- size: function
- cause: visual packing ignores padded pointer targets
- confidence: sure

## Overlap can bypass the configured visible peek
- where: src/layout/strip/row.ts:207 (overlapSpacing)
- scenario: In a 105px strip with fixed widths 20px and 100px, gap -15px, and overflowMode 'overlap', the default 24px peek should leave the entire narrow pane visible. The total equals usableMain after the negative gap is included, so the function exits before enforcing the peek. The second pane starts at x=5, covering 15px of the narrow pane. Holding the full 20px peek would leave 15px of trailing overflow.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: function
- cause: fit check runs before the peek floor
- confidence: sure

## Extent admission can place a pane outside the leading edge
- where: src/layout/strip/placed.ts:53 (placedOf)
- scenario: In a 100px strip with fixed widths 40px and 80px, gap -70px, and overflowMode 'unplaced', the second pane is admitted because the running extent ends at x=50. It starts at x=-30 and causes leading overflow even though the first pane fits by itself. With the configured gap and leading alignment, the second pane should be withheld.
- evidence: read
- severity: low
- fix: src/layout/strip/placed.ts
- size: function
- cause: admission checks trailing extent only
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
