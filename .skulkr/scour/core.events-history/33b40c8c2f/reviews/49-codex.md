## Gesture can disarm before it has ever announced an arm
- where: src/gesture.ts:247 (end)
- scenario: Subscribe to the gesture and cancel when the first non-null armed state is published. offer publishes the state before reportArm, so onArm receives null even though it has never received the offered target. A host that pairs setup on arm with teardown on disarm receives an unmatched teardown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unpublished arm counted as announced
- confidence: sure

## A no-op history transaction can discard redo when a shared value was copied
- where: src/history.ts:31 (sameTransactionSnapshot)
- scenario: Push a plain snapshot whose two panes share one size object, push a later change, undo, then end a no-op transaction with a snapshot round-tripped through JSON. Both panes still have the same size values. The second reference to the original shared object compares unequal to the second decoded copy, so history adds a duplicate checkpoint and truncates redo despite the promised comparison by value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cycle tracking conflates sharing with value equality
- confidence: sure

## A filtered same-parent cell drag is checked against its old cell
- where: src/layout-node-adapter.ts:189 (previewFilterChild)
- scenario: A filtered grid displays children in its first column. Drag a displayed pane from column 0 to column 1 within that grid. The same-parent early return gives includeChild the old cell, so the preview still includes the pane although the filter excludes it once the cell patch commits. The same mismatch occurs on a same-parent seam drop that clears a cell.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: membership equality bypasses prospective placement
- confidence: sure

## A split preview leaves the wrong tab selected when a stack shows drops
- where: src/layout-node-adapter.ts:631 (runStrategyWithOptions)
- scenario: A stack uses show: 'dropped' with C active. Preview splitting A onto B while C stays in the stack. The split branch preserves C as active, so the layout has no slot for B and cannot draw the split. Committing that same split selects the new wrapper and shows A and B, as covered by src/store.split-into.test.ts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arrival selection only applied to insert previews
- confidence: sure

## Split previews omit the placement patch from a custom float hook
- where: src/layout-node-adapter.ts:366 (projectDropChildren)
- scenario: A mounted custom strategy has float.release and float.place hooks and stores a floating pane's position in placement. Its layout clamps a pane's saved position to the viewport and its place hook writes the measured, clamped position to the replacement wrapper. Admission projects that patch and the commit applies it. The split preview supplies no wrapper ID to floatWrapProjection and keeps the incumbent's saved position, so a wrapper that is smaller than the original can be clamped to a different position during preview.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: split preview projects size without projecting placement
- confidence: sure

## Headless layout filters can mutate the store while children are being projected
- where: src/layout-node-adapter.ts:232 (projectContainerChildren)
- scenario: Call runStrategyForContainer with an includeChild filter that hides a pane when it encounters it and returns true. The headless helper calls the filter directly and commits the hide during layout, while projection is already iterating records captured before the write. The same filter through ContainerHost runs through the policy guard and the write is refused, as required by the Transactions section.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: public headless path bypasses the includeChild guard
- confidence: sure

## A second store can steal a registered machine's rollback owner
- where: src/fsm.ts:186 (Machine.[OWN])
- scenario: Create one visible root node and pass it to registerNode on two stores. Each store checks duplicates only in its own map. In the first store's transact, send hide on the shared lifecycle and throw. The second registration replaced the machine owner, so the transition runs and announces through the second store, and the first store's rollback cannot restore the shared lifecycle. Registration should reject a machine already owned by a different store or isolate its state.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: unguarded reassignment of a machine's transaction owner
- confidence: sure

## Gesture commit accepts an async callback that can write after cancellation
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: A host supplies an async commit that saves a target after awaiting an application confirmation, with a store transaction configured for undo. The callback type accepts it. release starts the callback, throws on its returned promise and ends as cancel, but confirmation later resumes the callback and its store write lands outside the undo transaction.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: void return type permits async callbacks
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 8 findings, files read: 13 -->
