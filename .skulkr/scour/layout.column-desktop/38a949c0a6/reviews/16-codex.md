## Title controls cover enabled side resize handles when the corners are disabled
- where: src/layout/desktop-controls.ts:184 (controlAffordances)
- scenario: A 200×100 window has `resize: ['e']` and `controls: ['close']` with the default end alignment. With no northeast corner, the between candidate ignores the east edge's inset and wins over the inset candidate (including on a tie). The close box occupies the rightmost pixels of the title band, overlapping the live east resize target. Both gestures should have separate targets.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts
- size: function
- cause: the between candidate reserves corner widths only
- confidence: sure

## Column accepts pocket configurations that silently disable pocket packing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: Change the documented pocket configuration from `{ w: 40, h: 40 }` to `{ w: 40 }` while making height optional in an application's settings UI. The config checker returns no problems because nested fields are all optional, but the packer drops the entire pocket and puts the small items back in the normal flow. Both dimensions are required for this option to take effect. A stored `{ w: 0, h: 40 }` also passes the checker and disables the pocket.
- evidence: read
- severity: low
- fix: src/layout/column.ts, src/layout/config-check.ts
- size: design
- cause: the pocket spec accepts optional finite numbers where the packer requires two positive dimensions
- confidence: sure

## Title controls overlap bottom resize handles on short windows
- where: src/layout/desktop-controls.ts:175 (controlAffordances)
- scenario: A 120×22 desktop window with `controls: ['close']` and `resize: ['s']` has a 22px default title band and a 6px bottom resize strip. The close box spans the full height of the window at the right end, so its bottom 6px occupy the same target as the resize strip. The control could fit entirely in the 16px above the strip.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts, src/layout/desktop/layout.ts
- size: function
- cause: control geometry ignores bottom resize affordances
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 5 -->
