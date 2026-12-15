## Graft can attach nodes after a transaction listener locks the destination
- where: src/snapshot/graft.ts:93 (graft)
- scenario: A synchronous transaction.begin listener sets lock.accept on the dock for the graft transaction. Graft already checked the lock and snapshot registration ignores destination locks, so the subtree attaches without force. If the listener instead sets lock.arrange, an indexed graft still reorders through the internal forced path.
- evidence: read
- severity: medium
- size: function
- cause: destination permissions checked before synchronous transaction listeners
- confidence: sure

## Indexed graft can throw after a registration listener removes the arrival
- where: src/snapshot/graft.ts:103 (graft)
- scenario: A host handling node.registered rejects the newly attached leaf and unregisters it, as structural observers can do. An indexed graft still calls ORDER_GRAFT_ROOT and throws NodeNotFoundError after the registration and removal. With a subtree, continuing the walk under a removed root can throw on a missing parent or attach a child to a replacement with the same ID.
- evidence: read
- severity: medium
- size: function
- cause: traversal and final reorder assume registrations survive synchronous observers
- confidence: sure

## A transaction listener can introduce an ID collision that leaves a partial graft
- where: src/snapshot/graft.ts:93 (graft)
- scenario: For a graft of group g with child c, a transaction.begin listener registers c elsewhere. The ID scan ran before the listener. Graft attaches g and then throws DuplicateNodeError on c, leaving g in the dock despite the documented collision guarantee.
- evidence: read
- severity: medium
- size: function
- cause: snapshot IDs checked before synchronous transaction listeners
- confidence: sure

## In-place hydrate can fail after discarding the old store if a registration listener removes a restored parent
- where: src/snapshot/deserialize.ts:65 (hydrate)
- scenario: A host's node.registered listener removes a workspace root it no longer wants to display. The listener can unregister the root during hydration. The recursive visit then attempts to attach the root's saved child and throws NodeNotFoundError after the previous store contents were wiped.
- evidence: read
- severity: medium
- size: design
- cause: hydrate publishes registration events before the restored subtree exists
- confidence: sure

## Serializing around a destroyed sibling leaves a pin pointing at the wrong slot
- where: src/snapshot/serialize.ts:42 (serializeNode)
- scenario: In childOrder [a, b, c], pin b at index 1 and send destroy directly to a's lifecycle, as the snapshot tests do. The saved order becomes [b, c], but b's saved placement still says pinned: 1, which names c's slot. Hydrating normalizes the pin to 0, so serializing the restored store also produces a different snapshot.
- evidence: read
- severity: low
- size: function
- cause: filtered child order and pin metadata serialized independently
- confidence: sure

## Migrated split groups lose descendant pane size limits at the outer gutter
- where: src/snapshot/migrate/v5.ts:199 (migrateToV5)
- scenario: A legacy horizontal split has a vertical split on its right, with two panes each declaring minSize.w of 200. The old split gutter combines their minima and keeps the right branch at least 200px wide. The migrated right branch is a group with no hints, so the outer strip gutter can shrink it below 200px even though the leaves retain their hints. Descendant maxSize constraints are lost at the same boundary.
- evidence: read
- severity: medium
- size: function
- cause: synthetic groups omit the size bounds formerly applied to whole subtrees
- confidence: sure

## Split migration drops the configured limits on future gutter drags
- where: src/snapshot/migrate/v5.ts:44 (stripConfigFor)
- scenario: A v4 workspace configured with minRatio: 0.25 and maxRatio: 0.75 lets either pane occupy at least a quarter of the split. After migration the strip carries neither limit. Its gutter can drag a hintless pane below a quarter of the available extent. This changes future gestures independently of the documented reset of the saved ratio.
- evidence: read
- severity: low
- fix: src/layout/strip/config.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: migration drops the legacy split's proportional drag bounds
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

<!-- done: 7 findings, files read: 11 -->
