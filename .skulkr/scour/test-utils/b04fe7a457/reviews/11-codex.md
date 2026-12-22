## Atomic fixture dispatch can resize a pane after the atomic callback locks it
- where: src/test-utils/dispatch-strategy-affordance.ts:82 (dispatch)
- scenario: Use the atomic proposal callback pattern in dispatch-strategy-affordance.test.ts and call store.setLock(right, { resize: true }) directly before write(), with the normal 100-to-80 width proposal for right. Validation sees right unlocked before the callback, and write() forces the resize after it is locked. The resize should be refused using the lock in effect at the write.
- evidence: read
- severity: low
- fix:
- size: function
- cause: placement checks precede the atomic callback
- confidence: sure

## Atomic fixture dispatch can commit only part of a paired placement update
- where: src/test-utils/dispatch-strategy-affordance.ts:80 (dispatch)
- scenario: Use the paired seam and atomic callback from dispatch-strategy-affordance.test.ts, moving or replacing left directly in the callback before calling write(). The per-pane currency check skips left but still resizes right to 80. A stale proposal must invalidate the paired resize as a unit, as it does when a pane has already moved before dispatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale targets skipped individually inside the atomic writer
- confidence: sure

## An explicit split ID can collide with the automatically chosen source wrapper
- where: src/test-utils/drop-outcome.ts:28 (planOf)
- scenario: In the drop.wrap fixture from structuralDrop.test.ts, leave stack-1 free, set split.wrapperId to stack-1, and omit the optional sourceWrapperId. The stack ID generator also chooses stack-1, because the split node has only been planned. Both withDropOutcome and commitDrop then hit DuplicateNodeError in splitInto. The hand-preview path skips the reserved split ID and can perform the same drop with stack-2 for the source wrapper.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generated stack ID ignores the reserved split ID
- confidence: sure

## Packing contract purity checks accept newly added undefined properties
- where: src/test-utils/pack-contract.ts:109 (describePackContract)
- scenario: A strategy normalizes a missing hint by assigning item.natural = undefined on each fixture item. A caller can now distinguish these items with Object.hasOwn or Object.keys, yet Vitest toEqual ignores keys whose value is undefined, so the entire contract can pass despite the documented input mutation. The same comparison allows adding an undefined option to the caller's options bag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: non-strict equality ignores undefined own properties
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
