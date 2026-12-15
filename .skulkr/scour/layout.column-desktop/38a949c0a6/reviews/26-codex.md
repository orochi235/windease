## Zooming a cascaded window moves its move-locked sibling
- where: src/layout/desktop-controls.ts:290 (dispatchControl)
- scenario: With a 24px cascade, open two windows without stored coordinates and give the second `lock.move`. Clicking Zoom on the first writes explicit coordinates for that window alone. It stops consuming its cascade slot, so the second window jumps from (24,24) to (0,0). Desktop's other operations that remove or reorder cascade slots preserve move-locked windows' displayed positions.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom proposals bypass cascade holds
- confidence: sure

## Column accepts an incomplete pocket configuration that disables pocketing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: A host sets `pocket: { w: 40 }` on a masonry gallery. The nested schema accepts the bag, but `packPocketSize` requires both dimensions, so the gallery silently runs without a pocket. The same thing happens with `pocket: { w: 40, h: 0 }`. The optional pocket itself needs two positive dimensions when supplied.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: optional unconstrained dimension fields
- confidence: sure

## Grid diagnostics keep a maxRows cap that runtime discards
- where: src/layout/config-check.ts:403 (checkKeys)
- scenario: With `{ cols: 3, rows: 2, maxRows: 4, maxItems: 20 }`, the checker treats `rows` as ignored by `cols`, leaves `maxRows` active and reports it as mutually exclusive with `maxItems`. The grid normalizer still clears `maxRows` just because `rows` was supplied, then ignores `rows` under fixed columns. Layout and acceptance therefore enforce no four-row cap and accept the allegedly conflicting configuration. The diagnostics and grid must agree on which bound survives.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: line
- cause: conflicting precedence in diagnostics and grid normalization
- confidence: sure

## Flat desktop icon options are validated only against the wrapper on a shared key
- where: src/layout/config-check.ts:269 (checkKeys)
- scenario: Configure `desktopStrategy(columnStrategy)` with the documented flat options form and `{ overflowMode: 'unplaced' }`. The column icon layer reads the value and leaves excess icons unplaced, but the checker reports that only `'clip'` or `'scroll'` is expected. The diagnostic needs to recognize the value as an active icon-layer option in the flat form.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: shared flat key loses the inner schema
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent from the working tree and the frozen commit `ce970170cc69d10ff499e9dd4aff738304b41268`.

<!-- done: 4 findings, files read: 5 -->
