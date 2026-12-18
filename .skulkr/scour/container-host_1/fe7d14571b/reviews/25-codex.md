## Intrinsic-width observers can stop tracking a pane's new ancestors after reparenting
- where: src/container-host/dom.ts:218 (observeNatural)
- scenario: A host subscriber reparents a measured element during a ResizeObserver delivery and keeps the observation active. If the same delivery processes another max-content pane next, maxContentWidth drains the old parent's pending child-list record with takeRecords. The deferred callback only remeasures and never calls watchAncestry. A later class change on the new wrapper that changes glyph widths while keeping the same measured box leaves the intrinsic width stale.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: line
- cause: drained mutation records bypass the ancestry refresh
- confidence: sure

## A split preview reports its full projected span as scroll overflow
- where: src/container-host/outcome-preview.ts:365 (previewLayout)
- scenario: Preview a split inside a 500 × 300 viewport whose 500-pixel wrapper contains panes with a combined minimum width of 600. The flattened pane reaches x = 600, which is copied into overflow.w as 600, and overflow.h is floored at 300 even though nothing overflows vertically. React adds these values to the viewport and sizes the preview box to 1100 × 600. The excess should be 100 × 0. The same accumulator also mixes slot-local excess with absolute pane edges, so it cannot correctly include a wrapper's trailing padding.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: absolute content edges mixed with overflow distances
- confidence: sure

## Changing a hand-set grid preview's flow anchor leaves the previous drop displayed
- where: src/container-host/inputs.ts:107 (sameHandDrop)
- scenario: Set a hand preview with cell { col: 0, row: 1, flowBefore: 'b' }, then keep the same pane, cursor and coordinates while removing flowBefore. The first request inserts before the flowed child b without reserving a cell. The second requests a cell reservation, but setPreview treats it as identical and retains the first trial.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: line
- cause: missing flowBefore in preview equality
- confidence: sure

## A split preview sizes a turned content pane's replacement with the unturned measurement
- where: src/container-host/outcome-preview.ts:192 (withWrapperSizes)
- scenario: A horizontal strip gives a content-sized pane measured at 100 × 40 and turned by 90 degrees a 40-pixel-wide footprint. Preview a split onto it with room available and no fixed width. The trial wrapper takes the pane's outer slot, carries its content-sizing hint and has no turn of its own. The injected natural width of 100 makes the outer strip widen the slot to 100 pixels and move its siblings as soon as the split is previewed. The borrowed measurement should describe the 40-pixel outer footprint.
- evidence: read
- severity: low
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: unturned measurement reused in a replacement's outer coordinates
- confidence: sure

## Files read
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 4 findings, files read: 6 -->
