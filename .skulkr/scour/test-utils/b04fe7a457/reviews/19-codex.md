## Seeded strip rows never exercise shares that leave space for unsized panes
- where: src/test-utils/strip-rows.ts:30 (rowFor)
- scenario: The seam-reach suite uses rowFor for all 300 seeds. Each generated share is at least 1, so any row with a share has a total of at least 100%. A documented row with a 25% share and an unsized pane exercises the strip path that gives the unsized pane the remainder, and none of the generated rows exercises that path.
- evidence: read
- severity: low
- fix: src/test-utils/strip-rows.ts
- size: line
- cause: share generator samples only whole units
- confidence: sure

## Copying a supported null-prototype option bag adds inherited keys
- where: src/test-utils/copy-plain.ts:13 (copyPlain)
- scenario: Put a null-prototype bag like the nested options fixture in src/layout/config-check.test.ts into a container config and captureStoreState. The recorded bag now inherits Object.prototype, so looking up an absent key such as toString returns a function where the live config returns undefined.
- evidence: read
- severity: low
- fix: src/test-utils/copy-plain.ts
- size: line
- cause: object spread normalizes the prototype
- confidence: sure

## A direct affordance can lay out with a different state than it dispatches with
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatch)
- scenario: Omit the optional state when driving an installed wrapper with persisted state, such as a desktop whose inner strategy has already updated its state. The helper computes the before geometry from initialState, while the forwarded hook reads persisted state from the store. A locked size hold can then be judged against a different pane extent from the one the hook used. ContainerHost passes the same current state to layout and dispatch.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.ts
- size: function
- cause: before-layout seeds state independently of the dispatch context
- confidence: sure

## The drop helpers apply plans that the pre-drop checks have already refused
- where: src/test-utils/drop-outcome.ts:37 (checksAt)
- scenario: Request a split onto a pane in one root while naming a different root as the hovered target. siteFor refuses the unrelated branch, but planOf still builds a split for the pane's actual parent and applyDrop runs it before consulting admits. A renameChild hook in that parent can run or throw even though the real release would refuse before attempting the split. A rollback cannot undo calls observed by a test spy.
- evidence: read
- severity: low
- fix: src/test-utils/drop-outcome.ts
- size: function
- cause: pre-drop refusal is deferred to the post-write admission check
- confidence: sure

## Bounded packing size checks allow quarter turns with rotation disabled
- where: src/test-utils/pack-contract.ts:102 (expectBoundedLayout)
- scenario: A shelf regression rotates one non-square box only in bounded mode with rotate omitted, stays inside the bin, and reports rotation 90. The checker swaps the expected width and height and accepts the box. The unrotated channel assertion runs only in scroll mode, so a regression confined to the crowded bounded path can pass.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: function
- cause: expected orientation is taken from the result without checking the input option
- confidence: sure

## Recorded placement events retain mutable previous-placement context
- where: src/test-utils/record-events.ts:34 (recordEvents)
- scenario: Patch a pane with a reusable size object, replace that size, then edit the original object after recording the second patch. The copy freezes the value of the second event's changes for comparison, but placementBefore on the copy still reads the edited original size from the borrowed event context. Both reads should describe the recorded emission.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/test-utils/record-events.ts
- size: function
- cause: event context is copied by reference
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/copy-plain.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/test-utils/strip-rows.ts

<!-- done: 6 findings, files read: 9 -->
