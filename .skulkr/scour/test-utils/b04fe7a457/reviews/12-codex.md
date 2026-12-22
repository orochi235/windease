## An explicit wrapper ID can collide with the other wrapper's automatic ID
- where: src/test-utils/drop-outcome.ts:27 (planOf)
- scenario: In the wrapped split fixture from src/dnd/structuralDrop.test.ts, omit the occupied-ID setup and set preview.split.wrapperId to the free ID stack-1. Leave sourceWrapperId omitted. The helper assigns stack-1 to both groups, so the trial and commit refuse a valid split. The hand-preview path already skips the explicit split ID when choosing the automatic source wrapper ID. The reverse collision also occurs if only sourceWrapperId is set to the first free split ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: automatic IDs ignore the explicit ID reserved by the same drop
- confidence: sure

## Packing purity assertions miss changes to keys with undefined values
- where: src/test-utils/pack-contract.ts:109 (describePackContract)
- scenario: On the ordinary no-options packing cases, a strategy that installs an own gap key with value undefined on the supplied settings changes the input object. Vitest's toEqual ignores undefined-valued object keys, so the purity checks still pass even though Object.keys and the in operator now see a change. The same loose comparison applies to items and the viewport.
- evidence: read
- severity: low
- fix:
- size: line
- cause: loose equality in input mutation checks
- confidence: sure

## Atomic affordance callbacks can apply a resize after locking the pane
- where: src/test-utils/dispatch-strategy-affordance.ts:83 (dispatch)
- scenario: Use the typed atomic callback pattern from src/test-utils/dispatch-strategy-affordance.test.ts with a 100px right pane and an 80px proposal. Have the callback call store.setLock(right, { resize: true }) before invoking write. The preflight checks the previously unlocked pane, and write forces the patch through the new lock. The corresponding arrange lock is checked again in write, but the resize lock and rendered-size exception are evaluated only before the callback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forced writes reuse lock validation from before the atomic callback
- confidence: sure

## Rollback snapshots equate a replacement node's machines with the original machines
- where: src/test-utils/store-state.ts:6 (plainNode)
- scenario: In a rollback test, unregister a visible pane and register a new pane with the same ID and values in the original slot, then throw. If rollback restores the version and record values but leaves the replacement pane installed, captureStoreState compares equal. The lifecycle, focus, and transit instances are reduced to their state strings. A caller holding the original machine would observe that identity and its subscriptions were lost. The snapshot needs an identity check for that rollback assertion while retaining value comparisons for independently built stores.
- evidence: read
- severity: low
- fix:
- size: design
- cause: rollback comparison discards machine identity
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts

<!-- done: 4 findings, files read: 7 -->
