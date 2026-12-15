## A graft bypasses destination locks set at transaction begin
- where: src/snapshot/graft.ts:93 (graft)
- scenario: A transaction.begin listener sets lock.accept on the destination, as the listener in src/tear.test.ts does for a tear. Graft checks the old lock before transact, then snapshot registration attaches the subtree even though the parent now refuses arrivals. An indexed graft likewise bypasses a newly set arrange lock. Graft should recheck the destination after the begin event and before attaching anything.
- evidence: read
- severity: medium
- fix: src/snapshot/graft.ts
- size: function
- cause: destination preflight precedes synchronous transaction.begin
- confidence: sure

## An indexed graft can reorder a different parent after its root moves
- where: src/snapshot/graft.ts:103 (graft)
- scenario: A node.registered listener routes the incoming root to a different container with moveNode. Graft then applies the original destination's at index to that second parent using forced reorder, even if that parent has lock.arrange. If the listener removes the incoming leaf instead, the same call throws NodeNotFoundError after registration. The requested slot should only apply to the same root while it remains in the original destination.
- evidence: read
- severity: medium
- fix: src/snapshot/graft.ts
- size: function
- cause: forced post-registration reorder lacks a live identity and parent check
- confidence: sure

## Hydration can erase the old store and then abort while restoring children
- where: src/snapshot/deserialize.ts:64 (hydrate)
- scenario: Restore a saved container with children into a live store whose node.registered listener removes the container capability from that ID. removeContainer succeeds because hydration registers the parent with an empty childOrder. The next child registration throws parent-not-container after the old tree has been wiped. The replacement needs to establish its parent-child links before registration callbacks can invalidate those links.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts, src/store/lifecycle.ts
- size: design
- cause: synchronous registration events expose unpopulated parents during wholesale replacement
- confidence: sure

## Migration keeps the obsolete locked key on explicitly unlocked panes
- where: src/snapshot/migrate/v4.ts:11 (foldLegacyPlacementLock)
- scenario: Hydrate a v3 pane with placement.locked set to false, a value used by the old nodeToLayoutItem fixture visible in commit 2248655b. The pane remains unlocked, but its old key survives in placement and in subsequent v5 saves. CLAUDE.md says hydration drops that key. Legacy subtree grafts retain the same stale key in rootPlacement.
- evidence: read
- severity: low
- fix: src/snapshot/migrate/v4.ts
- size: line
- cause: obsolete key deletion is conditional on creating a lock
- confidence: sure

## Migrating a strict split can withhold panes the old layout displayed
- where: src/snapshot/migrate/v5.ts:44 (stripConfigFor)
- scenario: A legacy container with recursive: false has three shown panes registered by the host and no persisted split state. The old split strategy applied its pair restriction in canAccept and still built a tree and placed all three panes from initialState. Migration falls back to a flat strip with maxItems: 2, which leaves one already saved pane unplaced. Preserve the distinction between refusing incoming drops and rendering children already in the tree.
- evidence: read
- severity: medium
- fix: src/snapshot/migrate/v5.ts, src/layout/strip/strategy.ts
- size: design
- cause: drop admission rule converted to a placement cap
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 5 findings, files read: 11 -->
