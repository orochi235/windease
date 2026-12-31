## Flattening desktop options drops a live grid drop rule
- where: src/reconcile.ts:435 (scopedConfigPatch)
- scenario: Start a desktop wrapping a grid with declared `{ inner: { cols: 2 } }`. The host then updates its live inner bag to `{ cols: 2, drop: { cell: true, fit: 'refuse' } }`. When the next declaration is the equivalent flat `{ cols: 2 }`, reconciliation retains the live rule in the intermediate inner bag but filters it out of the final patch because `drop` is a container config key. With no outer drop override, the desktop had been passing the nested rule to the grid. The grid now loses cell targeting and its strict fit check even though the declaration only moved `cols`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening filters a container key that the inner strategy reads
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
<!-- done: 1 findings, files read: 8 -->
