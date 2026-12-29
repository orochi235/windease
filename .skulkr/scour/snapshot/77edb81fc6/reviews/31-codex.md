## In-place restore uses a root list that departure hooks can invalidate
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: Load a workspace in place while an outgoing container has a strategy departure hook that closes a second root as one of its children leaves. The second root is still in the captured list, so hydrate tries to unregister it again, throws an unknown-node error, and rolls the load back. A hook that opens a new root instead can leave that root in the restored workspace. These are synchronous strategy participants, not store listeners. The Transactions section in docs/concepts.md permits their writes, and src/store.participants.test.ts exercises synchronous unregister and register calls from departure hooks.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: fixed teardown list across mutating strategy hooks
- confidence: sure

## Migrating two explicit pane sizes permanently erases the second pane's saved extent
- where: src/snapshot/migrate/v5.ts:140 (preserveFirstExplicitSize)
- scenario: Load a horizontal legacy pair whose visible panes have explicit widths of 240 and 300. The first width takes precedence while both are shown, but migration deletes the second width from placement. Hiding or removing the first pane, or moving the second to another horizontal row, now leaves the second with no explicit width. The old split ignored that width only while the first explicit pane participated, and a move carries placement. This loses a saved pixel size independently of the documented loss of split ratios.
- evidence: read
- severity: medium
- fix: src/layout/strip/extent.ts
- size: design
- cause: transient sizing precedence implemented as permanent data deletion
- confidence: sure

## Leaves reparented by split migration lose their configured drag handles and drop filter
- where: src/snapshot/migrate/v5.ts:309 (migrateToV5)
- scenario: Migrate the three-pane legacy split used by src/snapshot.test.ts with the tested config `{ accepts: { kinds: ['panel'] }, reorder: 'handle' }`. The outer strip keeps these keys, but the inner strip becomes the direct parent of the two nested panes and has neither key. Without individual DragHandles, their marked grips stop starting drags. If the inner group is a drop target, its filter also no longer rejects non-panel sources as the legacy parent did.
- evidence: read
- severity: medium
- fix: src/snapshot/migrate/v5.ts
- size: function
- cause: shared container config applied only to the outer strip
- confidence: sure

## Grafting a visible tab into a just-loaded stack ignores its arrival selection policy
- where: src/snapshot/graft.ts:106 (graft)
- scenario: Deserialize a destination with an existing active tab and `show: 'dropped'`, then graft a visible saved tab into it in the next synchronous statement. Graft calls the registered-child selection path, which suppresses selection during the destination's initial microtask build window. The previous tab stays active even though the destination snapshot was already populated. Grafting after a microtask activates the same tab.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: explicit graft classified as initial population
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
