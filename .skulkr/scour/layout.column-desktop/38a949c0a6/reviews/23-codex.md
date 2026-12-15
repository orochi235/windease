## Zooming one cascaded window moves a move-locked sibling
- where: src/layout/desktop-controls.ts:290 (dispatchControl)
- scenario: With cascade 24, two windows with no stored coordinates appear at (0,0) and (24,24). Lock the second window's move axis and click Zoom on the first. The zoom patch supplies both coordinates for the first window, so it no longer consumes a cascade slot and the locked sibling jumps to (0,0). The sibling should retain its displayed position, as it does when a title drag takes the first window out of the cascade.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom proposals bypass cascade holds
- confidence: sure

## An incomplete column pocket passes config validation and never runs
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: Set `pocket: { w: 80 }` on a column layout containing small tiles. The checker returns no issues because nested fields are optional. The pocket pass requires both dimensions, so the tiles stay in ordinary flow. The checker should report the missing height when a pocket is supplied.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: the pocket schema cannot require fields within a supplied object
- confidence: sure

## A nested desktop reports the same controls conflict twice
- where: src/layout/desktop-controls.ts:74 (withControlConflicts)
- scenario: Configure `desktopStrategy(desktopStrategy())` with `controls: ['zoom'], minimizable: true` in the outer options. The composite already forwards the inner desktop's flat controls conflict, and this helper appends the same rule. Checking the configuration produces two identical messages about `minimizable` being ignored. One diagnostic should describe the shared flat setting.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: a conflict is appended after composition deduplicates rules
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent from the working tree and from commit `ce970170cc69d10ff499e9dd4aff738304b41268`.

<!-- done: 3 findings, files read: 5 -->
