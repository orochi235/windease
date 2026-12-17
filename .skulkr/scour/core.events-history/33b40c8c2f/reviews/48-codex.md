## An earlier entry callback runs after a transaction revisits its state
- where: src/fsm.ts:152 (Machine.announce)
- scenario: Register a node with a lifecycle machine whose visible entry callback starts an effect. Show, hide, and show that node in one store transaction. At delivery both visible transitions pass the state check because each send queued a separate batch and the final state is visible. The entry callback for the superseded first show starts the effect as well as the final callback, despite the stale-entry guard.
- evidence: read
- severity: medium
- size: function
- cause: Delivery tests the current state value instead of the identity of the latest transition.
- confidence: sure

## History can record an unchanged plain snapshot when a shared object is copied
- where: src/history.ts:31 (sameTransactionSnapshot)
- scenario: A host snapshots two panes that share the same immutable size object. After undo, its restore clones the size for each pane, as can happen when restoring JSON. A transaction ending with these same sizes now compares one formerly shared object against two distinct equal objects. The second comparison returns false and truncates redo. With the snapshots reversed the same comparison succeeds.
- evidence: read
- severity: medium
- size: function
- cause: Cycle tracking permits only one counterpart per object from the left snapshot.
- confidence: sure

## Gesture commit accepts async callbacks that fail after starting work
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A host passes an async commit that awaits a confirmation or a save before applying the drop. The callback type accepts it, so release starts the work, then throws and cancels the gesture when it sees the returned promise. The callback resumes and can still apply the drop after cancellation and outside its undo transaction.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: The void callback type accepts promise-returning functions.
- confidence: sure

## A strip registered under an alias loses nested resize-lock protection
- where: src/layout-node-adapter.ts:110 (isLayoutStrip)
- scenario: A host registers stripStrategy under both strip and row, then uses row for a nested strip inside an outer strip. A visible grandchild in the nested strip has lock.resize. The alias stops the descendant walk, so the outer seam can resize the nested strip and change the locked pane's extent. Register the identical strategy under strip and the same pane protects the outer seam.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: Strategy recognition compares the registry key with a fixed string.
- confidence: sure

## A same-parent cell preview can draw a pane its host will filter out on drop
- where: src/layout-node-adapter.ts:187 (previewFilterChild)
- scenario: A grid host includes only panes in columns 0 and 1. Drag a pane from column 1 to column 2 in the same grid. The preview filter sees column 1 because the node's parent did not change, so the grid previews the pane in column 2. Once the cell patch commits, the same filter excludes it and the pane disappears.
- evidence: read
- severity: medium
- size: function
- cause: The same-parent shortcut skips projecting placement changes, and the full layout path filters the source's original record.
- confidence: sure

## Wrapped stacks preview an arrival with different tab selection than the commit
- where: src/layout-node-adapter.ts:703 (runStrategyWithOptions)
- scenario: Lay out a floatingStrategy(stackStrategy) container with inner.show set to dropped and an existing selected tiled tab. Preview an incoming tiled pane. The adapter reads show and writes activeId at the top level, so the inner stack keeps showing the old tab. Moving the pane through the attached host selects it in the inner config.
- evidence: read
- severity: medium
- size: function
- cause: The preview detects a wrapped stack but updates the outer option bag.
- confidence: sure

## A retained split preview draws a split the store rejects when the source would prune its target
- where: src/layout-node-adapter.ts:416 (isAvailablePreview)
- scenario: An outer strip contains an auto-pruning group with one pane. Request a split of that pane onto its own group with ContainerHost.setPreview. The adapter projects a replacement slot where the group stood and draws both panes. Store.splitInto rejects that same pair because removing the source would prune the target group. This also affects a retained preview if another child of the target is removed while the preview is active.
- evidence: read
- severity: medium
- size: function
- cause: Split preview admission checks whether the destination parent dissolves but omits the store's check for whether the onto-child dissolves.
- confidence: sure

## Direct layout filters can mutate the store while a layout is being projected
- where: src/layout-node-adapter.ts:232 (projectContainerChildren)
- scenario: A headless caller passes an includeChild callback to runStrategyForContainer and uses a store setter in it to hide a pane rejected by the filter. The setter commits and delivers listeners while the old child list is being filtered, and the strategy can receive records from before those changes. ContainerHost wraps the same callback to refuse store mutations, as required by the transaction contract. The adapter's direct path has no such guard, including its preview checks.
- evidence: read
- severity: medium
- size: function
- cause: The policy guard lives in the host wiring and the public adapter invokes the supplied callback directly.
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
