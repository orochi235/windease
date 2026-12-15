## Indexed graft can reorder a child in the wrong container
- where: src/snapshot/graft.ts:103 (graft)
- scenario: A synchronous node.registered listener moves the arriving subtree from the requested dock to a different dock. The deferred at: 0 reorder runs against the child's new parent, even if that dock has since been arrange-locked. The insertion index belongs to the original dock and should not be applied to the new one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred reorder resolves parent again by child ID
- confidence: sure

## Graft accepts a destination that becomes locked at transaction.begin
- where: src/snapshot/graft.ts:93 (graft)
- scenario: A transaction.begin listener implementing a host's read-only mode sets lock.accept on the destination when the graft starts. The existing check has already passed, and snapshot registration bypasses the lock, so the subtree still lands. The same timing can bypass lock.arrange for an indexed graft.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination permission checks precede synchronous transaction observers
- confidence: sure

## Snapshot registration can throw halfway through when a listener removes a container
- where: src/snapshot/graft.ts:99 (graft)
- scenario: A snapshot contains a group with two children. A node.registered listener removes the group's still-empty container to enforce the host's current layout policy. The first child registration throws because its parent no longer has a container, after the group was already added. In-place deserialize has the same walk and can also lose the old tree before this throw. Registration needs to complete the group before announcing it, or account for the observer invalidating the record.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts, src/store/lifecycle.ts
- size: design
- cause: traversal assumes registered parents survive synchronous registration observers
- confidence: sure

## Nested split migration loses pane size limits at the outer seam
- where: src/snapshot/migrate/v5.ts:198 (convert)
- scenario: A horizontal legacy split has a vertical split on its left, with both left panes declaring hints.minSize.w of 200. The old outer seam respected the 200px floor through subtreeMin. The migrated outer strip sees an unhindered group and can resize it below 200px. The inner vertical strip stretches both panes across that narrower group, so the limit is lost even though both original hints survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated groups do not carry subtree sizing constraints
- confidence: sure

## Split migration drops configured gutter travel limits
- where: src/snapshot/migrate/v5.ts:44 (stripConfigFor)
- scenario: A saved two-pane split configured with minRatio: 0.25 and maxRatio: 0.75 opens as a strip. The new seam can be dragged past either quarter-width boundary, which the old reducer enforced on every drag. These are bounds on future gestures, independent of resetting the saved pane ratio.
- evidence: read
- severity: low
- fix: src/layout/strip/config.ts, src/layout/strip/drag/travel.ts, src/layout/strip/drag/dispatch.ts
- size: design
- cause: migration has no representation for proportional seam bounds
- confidence: sure

## In-place loading records teardown as separate history steps
- where: src/snapshot/deserialize.ts:49 (hydrate)
- scenario: Use the history wiring from src/history.test.ts that captures a snapshot on transaction.end and on store subscription. Load another saved workspace directly with deserialize(store, snap) as in the README. Each old root's unregister transaction commits an intermediate history entry, including an empty tree, before subscriptions capture the restored tree. The first undo after a load restores the empty tree instead of the previous workspace.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown transactions close before snapshot registration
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

<!-- done: 6 findings, files read: 11 -->
