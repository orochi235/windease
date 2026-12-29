## A strategy departure hook can leave an extra root in an in-place restore
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: A target root hosts a custom strategy whose departure hook registers an independent recovery root when a child is destroyed. Hydrating the target destroys that child, runs the hook, and enumerates only the roots captured before the hook ran, so the recovery root survives alongside the saved roots. This differs from the ruled-out listener case: `observeLifecycle` calls `departFrom` during destruction, and `participants.ts` runs the strategy hook in a nested mutation before commit. The target should contain the snapshot's roots after replacement.
- evidence: read
- severity: medium
- size: function
- cause: one-time enumeration of roots during hook-capable teardown
- confidence: sure

## A departure hook that removes another root can abort an otherwise valid restore
- where: src/snapshot/deserialize.ts:73 (hydrate)
- scenario: The target has roots A and B in that order. A's attached strategy closes an auxiliary workspace B from its synchronous departure hook when A's child is destroyed, using the same nested store mutation allowed by the departure-hook tests. The restore then calls unregisterNode(B) on the captured ID, throws NodeNotFoundError, and rolls back the load. Removing B already satisfied that part of the wipe.
- evidence: read
- severity: medium
- size: line
- cause: unregister uses a root ID captured before strategy hooks run
- confidence: sure

## Unmounting a React preset at transaction.begin can strand its restored node
- where: src/snapshot/deserialize.ts:62 (hydrate)
- scenario: Save a mounted JSX-owned panel, then restore it in place while a transaction.begin listener synchronously unmounts that panel, for example through React flushSync. Commit delivers transaction.begin before the queued restore observer adopts the replacement lifecycle. The preset cleanup unsubscribes that observer and compares the restored record to the old lifecycle, so it skips unregistering the panel. The restored panel remains in the store after its owning JSX is gone.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts, src/react/useNodeBinding.ts
- size: design
- cause: restore ownership handoff runs after the first public transaction listener
- confidence: sure

## Restoring a wide container repeatedly copies its entire child order
- where: src/snapshot/build-node.ts:76 (registerSnapshotTree)
- scenario: Load a saved justified gallery with 20,000 photos under one parent. The walk registers each photo independently, and each registration appends by copying the parent's accumulated child order. That copies roughly 200 million child references on the calling thread before the gallery can render. Fresh hydrate, in-place hydrate, and graft share this path. The saved order is already available and could be installed in bulk.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/store.ts, src/store/move/order.ts
- size: design
- cause: per-child immutable appends during bulk registration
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
