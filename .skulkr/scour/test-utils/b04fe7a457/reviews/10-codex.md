## A locked resize throws from the fixture helper where the host refuses it
- where: src/test-utils/dispatch-strategy-affordance.ts:76 (dispatch)
- scenario: A custom strategy's affordance omits the optional affects list and proposes changing a resize-locked child's width from 100 to 120. The helper calls assertPlacementPatch without force, throwing a LockedError. ContainerHost refuses that same proposal without throwing, so a fixture cannot exercise the host's refusal through this helper.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing lock refusal before patch validation
- confidence: sure

## An explicit split ID can collide with the automatically chosen source wrapper ID
- where: src/test-utils/drop-outcome.ts:28 (planOf)
- scenario: Use the wrapped-source split fixture in src/dnd/structuralDrop.test.ts with an empty stack ID namespace and set preview.split.wrapperId to stack-1, leaving the source-wrapper override omitted. planOf assigns stack-1 to both new containers because the automatic maker only checks registered nodes. The helper's trial and commit cannot perform this valid split. tryHandPreview reserves the explicit ID and uses stack-2 for the source wrapper.
- evidence: read
- severity: low
- fix:
- size: function
- cause: automatic ID selection ignores the reserved split ID
- confidence: sure

## The bounded rotation check accepts a false overflow report
- where: src/test-utils/pack-contract.ts:389 (describePackContract)
- scenario: A packer places the rotated 20 × 150 fixture as a 150 × 20 rectangle inside the 200 × 100 bin but reports overflow for its original height. The bounded rotation case passes because it checks the rectangle and unplaced, while the bounded no-overflow case never enables rotation. The contract should reject overflow for a placement that fits the bin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing overflow assertion on the bounded rotation path
- confidence: sure

## An event listener can rewrite an already recorded event
- where: src/test-utils/record-events.ts:31 (recordEvents)
- scenario: Record node.reordered and attach a listener that changes the payload's mutable toIndex field while simulating an interfering listener. The tap runs first but saves the same payload object the listener receives. An assertion after the reorder reads the listener's value instead of the emitted index.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the recorder retains the live payload reference
- confidence: sure

## Store rollback comparisons omit the registered machine attachments
- where: src/test-utils/store-state.ts:35 (captureStoreState)
- scenario: A register-and-rollback check such as those in src/store/trial.test.ts uses captureStoreState to detect leftover state. If writeSubscription rolls back the node records but leaves the temporary node's entry in lifecycleSubscriptions, the before and after captures compare equal even though the store retains the attachment. The helper omits the journaled registry entirely.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the snapshot omits the machine attachment registry
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts

<!-- done: 5 findings, files read: 7 -->
