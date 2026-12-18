## Split migration reverses surviving pins when their old slots collide
- where: src/snapshot/migrate/v5.ts:294 (migrateToV5)
- scenario: A legacy split has visible leaves A, B, C in a nested tree and hidden children D and E pinned at original indices 3 and 4. Migration reduces the root order to A, a group, D, E. Both pins are clamped to index 3 by placeRunRespectingPins. D claims it first and E fills index 2, reversing the two pinned siblings. They should keep their relative order at indices 2 and 3, as pins do when their old slots no longer fit after removal.
- evidence: read
- severity: medium
- size: line
- cause: independent slot clamping without preserving pinned sibling order
- confidence: sure

## Hydration silently clears focus from a pane moved into a hidden container
- where: src/snapshot/deserialize.ts:61 (hydrate)
- scenario: Focus a visible pane and use store.moveNode to move it into an already-hidden container. The move accepts the destination and settle remembers the pane without clearing focusedId. Serialize then records both the focused pane and its hidden parent. The snapshot passes focus validation, but restoreFocus declines focus under the hidden ancestor, so the loaded store has a null focusedId. Saving and restoring this live tree silently changes focus. If the hidden-ancestor rule is meant to hold throughout, the move should settle focus before the tree can be saved.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/focus/succession.ts
- size: design
- cause: move settlement and snapshot restoration apply different focus eligibility rules
- confidence: sure

## Split migration drops configured bounds for subsequent seam drags
- where: src/snapshot/migrate/v5.ts:224 (migrateToV5)
- scenario: Save a legacy split configured with minRatio: 0.25 and maxRatio: 0.75, two panes without size hints, and a 50/50 seam. After loading, a user can drag the seam beyond three quarters of the row. The legacy reducer clamped each drag to the configured band, but the migrated strip has no corresponding bounds. The initial 50/50 position is independent of the lost drag constraint.
- evidence: read
- severity: low
- fix: src/layout/strip/config.ts, src/layout/strip/drag/dispatch.ts, src/layout/strip/bounds.ts
- size: design
- cause: translating split geometry without its configured drag limits
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/migrate/v6.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 3 findings, files read: 12 -->
