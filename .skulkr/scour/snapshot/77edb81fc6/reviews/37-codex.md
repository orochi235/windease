## A strategy departure hook can leave unsaved roots behind after an in-place restore
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: Attach a container host with a custom strategy whose saved state is initialized and whose depart hook registers a fallback root when its child leaves. Restore an empty snapshot into that store. Unregistering the old tree destroys the child and calls the strategy hook inside the transaction, after hydrate has copied the old root list. The fallback root survives the restore. The structural-reentrancy restriction on event listeners does not apply to strategy departure hooks, which can mutate the store during the operation.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: wholesale teardown runs mutation-capable departure hooks
- confidence: sure

## A migrated split with one fixed-size child no longer fills its container
- where: src/snapshot/migrate/v5.ts:247 (migrateToV5)
- scenario: Save a legacy split with a single visible pane, a bare-leaf state, and placement.size.w = 180, such as a pane moved from a strip into an empty recursive split. In a 600px container, the legacy strategy placed its only leaf across all 600px. Migration keeps the 180px request and adds a share, but strip gives the pixel request priority, so the restored pane occupies 180px. The same regression applies to an uninitialized recursive split with one visible child.
- evidence: read
- severity: medium
- size: function
- cause: flat fallback carries pixel sizes the legacy leaf layout ignored
- confidence: sure

## A migrated stack applies its default height beside a fixed pane
- where: src/snapshot/migrate/v5.ts:186 (migrateToV5)
- scenario: Save a legacy vertical stack configured with fill: false and defaultItemSize: 50, with one pane set to 100px by placement.size.h and a second pane with no size or hints. At 500px with no gap or padding, legacy stack uses its explicit-size path and gives the second pane the remaining 400px. The migrated strip uses defaultItemSize for the second pane and leaves 350px empty. This depends on the documented legacy fill: false and defaultItemSize options.
- evidence: read
- severity: medium
- size: design
- cause: strip honors defaultItemSize in the stored-size branch where legacy stack ignored it
- confidence: sure

## A migrated stack compresses preferred heights that previously overflowed
- where: src/snapshot/migrate/v5.ts:186 (migrateToV5)
- scenario: Save a legacy stack with two panes requesting preferredSize.h of 300px and no placement sizes, then restore into a 500px viewport. The old stack assigned 300px to each pane and extended to 600px. The migrated strip clamps the preferred heights to the 500px budget and gives each pane 250px. A legacy stack that uses its children's preferred sizes to extend past a short viewport loses that behavior on load.
- evidence: read
- severity: medium
- size: design
- cause: legacy stack's preferred-size branch never compressed panes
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

<!-- done: 4 findings, files read: 12 -->
