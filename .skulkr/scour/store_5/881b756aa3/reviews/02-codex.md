## Truth node iteration silently skips nodes inserted during traversal
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: A consumer iterates store.truth.nodes and registers a second pane while visiting the first, for example when installing a companion pane that the same pass should initialize. The new pane is in the map immediately, but keys(), values(), entries(), and forEach skip it because they capture the IDs before traversing. ReadonlyMap permits mutation through the Store, and ordinary Map traversal visits a newly inserted entry before the iterator is exhausted. Published iteration also differs between passthrough and a throttled publisher's ordinary Map.
- evidence: read
- severity: low
- fix: src/store/write.ts
- size: design
- cause: rollback-safe traversal snapshots the key set
- confidence: sure

## Wrap eligibility can lay out the source's entire floating ancestor on every hover
- where: src/store/wrap.ts:450 (wrapKeepsTarget)
- scenario: Float a two-pane auto-unsplit group in a hosted floating container, then clear its preferred size with setHints so its extent comes from layout while its float size record remains. Drag one pane over a split target outside that group. The pointer-move intent check only needs to know whether the target survives, but projectDeparture builds the promoted sibling's placement and sizing anyway. recordedFloatSize can capture the floating ancestor's entire row and call its strategy's layout before wrapKeepsTarget throws that geometry away. Hover cost then depends on the unrelated source ancestor's children and strategy, even with one dragged pane and a small target.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: structural eligibility uses a geometry-producing projection
- confidence: likely

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 2 findings, files read: 4 -->
