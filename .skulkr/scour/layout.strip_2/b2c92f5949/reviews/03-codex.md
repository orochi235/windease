## A strip seam advertises endpoints that its resize dispatcher refuses
- where: src/layout/strip/layout.ts:88 (layoutStrip)
- scenario: Put fixed-width panes of 100, 100 and 50 px in a 200 px strip with `overflowMode: 'unplaced'` and default redistribution. The third pane is withheld and the first seam reports a minimum of 0 px. Moving the seam to that minimum would admit the third pane, so dispatch clamps the first pane to just above 50 px to preserve the current visible set. The advertised endpoint should reflect the admission constraint.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts, src/layout/strip/drag/dispatch.ts
- size: design
- cause: bounds omit the dispatch admission check
- confidence: sure

## A full end-aligned overlap strip advertises leftward seam travel that does nothing
- where: src/layout/strip/layout.ts:98 (layoutStrip)
- scenario: Lay out two 100 px panes in a 200 px strip with `justify: 'end'`, `overflowMode: 'overlap'` and default redistribution. The seam advertises that it can move from 100 px down to 0 because the second pane can absorb the first pane's width. A 20 px left drag takes the overlap path, which models shrinking only the first pane. End alignment puts the freed space back before it, so the modeled seam stays at 100 and dispatch writes nothing. The second pane should grow to 120 px and the seam should move to 80 px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: overlap drag bypasses full end-aligned redistribution
- confidence: sure

## A toolbar default creates scroll overflow on a proportional pane
- where: src/layout/strip/row.ts:55 (resolveRow)
- scenario: In a 100 px strip with `overflowMode: 'scroll'`, `fill: false` and `defaultItemSize: 80`, place one 60 px fixed pane and one hintless pane with `placement.share: 1`. The proportional pane should take the 40 px left by the fixed pane. The intrinsic budget instead includes an 80 px toolbar default for the share pane, even though request construction skips that default for shares. The proportional pane gets 80 px and the layout reports 40 px of overflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intrinsic budgeting treats a share pane as a default-sized pane
- confidence: sure

## A pane can be withheld when fractional pixel widths fit exactly
- where: src/layout/strip/placed.ts:52 (placedOf)
- scenario: Use `overflowMode: 'unplaced'` with two fixed panes of 10.3 and 20.6 px in a 30.9 px strip without padding or gaps. Their widths add to 30.900000000000002 in JavaScript, so the strict comparison withholds the second pane. Both should fit within the same pixel tolerance the layout uses to decide whether to report overflow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fit comparison lacks a pixel tolerance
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
