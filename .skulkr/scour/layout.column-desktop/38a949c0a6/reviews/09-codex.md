## A zero column count falsely reports that width and alignment are ignored
- where: src/layout/column.ts:81 (columnStrategy.configConflicts)
- scenario: A responsive host derives a count by rounding down while its viewport is narrower than one column. With `{ cols: 0, columnWidth: 100, justify: 'end' }` and a 150px viewport, the checker reports an exclusive width and an ignored alignment, but layout falls back to the 100px column and uses the alignment to start it at x=50. The diagnostics should follow the same count validity rule as layout.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: conflict validation accepts a count the strategy rejects
- confidence: sure

## Mutually exclusive keys can be reported even when both are inactive
- where: src/layout/config-check.ts:274 (checkKeys)
- scenario: During migration of `desktopStrategy(columnStrategy)` from flat config, pass `{ cols: 2, columnWidth: 100, inner: { cols: 3 } }`. The checker correctly identifies both flat keys as ignored by `inner`, then additionally tells the host to choose one of those two keys. The active column config has only one sizing mode, so there should be no exclusivity diagnostic.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: flat conflicts are evaluated even when nested config replaces the flat bag
- confidence: sure

## Zooming and restoring a cascaded window collapses its siblings onto its slot
- where: src/layout/desktop-controls.ts:205 (dispatchControl)
- scenario: Open two normally sized windows A and B without explicit positions on a desktop with zoom controls. They cascade to (0,0) and (24,24). Zoom A and press restore. Both windows end at (0,0), so B can cover A and its restore controls. Restoring A should recover the original cascade. The restore patch gives A explicit x/y, so A no longer consumes a cascade slot and B stays at the first slot.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: design
- cause: the zoom record saves displayed coordinates but loses implicit position
- confidence: sure

## A misspelled pocket dimension silently disables column pocketing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: Configure `pocket: { w: 40, height: 40 }` with ordinary 20×20 items. The config checker accepts the object as valid, then `packPocketSize` rejects it because it has no `h`, leaving the small items in the main flow. The checker should diagnose the unknown `pocket.height` key and suggest `pocket.h`.
- evidence: read
- severity: low
- fix: src/layout/column.ts
- size: line
- cause: the spec checks the pocket bag without checking its keys
- confidence: sure

The listed `src/layout/desktop.ts` is absent from the frozen commit. The desktop implementation is under `src/layout/desktop/`, which I consulted for call context.

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 5 -->
