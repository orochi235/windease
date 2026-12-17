## Returning to the same machine state before commit runs an obsolete entry hook
- where: src/fsm.ts:156 (Machine.announce)
- scenario: A registered lifecycle machine with an entry hook for visible starts hidden. A single store transaction sends show, hide, then show. On commit both show deliveries see the final visible state and call the hook, including the first entry that the intervening hide invalidated. Only the final entry should run, as with a superseded entry during nested observer delivery.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: design
- cause: stale entry check compares state values across separately queued announcements
- confidence: sure

## An unchanged serialized Date can erase redo at transaction end
- where: src/history.ts:28 (sameTransactionSnapshot)
- scenario: Put a Date in node metadata, capture store snapshots in history, and undo with deserialize. An unchanged transaction-end snapshot freshly serializes the restored Date. The comparison rejects its Date prototype despite an unchanged timestamp, so the unchanged transaction pushes an entry and discards redo.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: function
- cause: value comparison only recognizes plain objects and arrays
- confidence: sure

## Registering the same node in a second store silently takes over its machines
- where: src/fsm.ts:187 (Machine ownership attachment)
- scenario: Register one fresh root Node in two Stores, for example while building a second workspace from existing records. Both registrations attach observers, but the second replaces the single owner. Run showNode inside a transaction in the first store and then throw. The machine change commits and the second store's listeners fire before the first transaction ends. Rolling back the first store cannot restore the machine state because the second store journaled it.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/write.ts
- size: design
- cause: ownership can be overwritten while an earlier attachment is still active
- confidence: sure

## Gesture commit accepts async functions that can write after cancellation
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: A custom drag host supplies an async commit that awaits an asset or confirmation before moving the dragged node. The callback type accepts it. release starts the callback, rejects its returned promise as an invalid synchronous callback, and ends the gesture as canceled. When the awaited work resolves, the callback still moves the pane outside the gesture's undo transaction.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: design
- cause: TypeScript allows async functions in void callback positions
- confidence: sure

## Same-parent preview filters see the source's old grid cell
- where: src/layout-node-adapter.ts:189 (previewFilterChild)
- scenario: A host filters grid children by placement.cell, for example showing only panes assigned to a particular column. Drag a pane to a different cell in the same grid. The filter receives its current record because its parent ID matches, so a pane can remain in the preview after crossing out of the rendered column, or stay excluded when it moves in. The committed drop patches the cell and the renderer then reverses its preview decision.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: same-parent shortcut skips the prospective placement patch
- confidence: sure

## Generic cell previews pass the wrong placement to custom layouts
- where: src/layout-node-adapter.ts:664 (runStrategyWithOptions)
- scenario: A custom strategy reads item.placement.cell to lay out panes and supplies a cell drop intent. During a same-parent cell preview the adapter leaves the old cell on the item. For a cross-parent arrival it can strip the source cell without setting the requested one. A strategy using its ordinary placement logic therefore lays out the preview in a different cell from the committed drop.
- evidence: read
- severity: medium
- fix: src/layout/preview-items.ts
- size: function
- cause: projected cell exists only on preview metadata, leaving the item projection to each strategy
- confidence: sure

## Split previews apply a wrapped stack's fallback at the wrong config level
- where: src/layout-node-adapter.ts:640 (runStrategyWithOptions)
- scenario: Use a stack inside a floating wrapper with inner config selecting the middle tab and fallback set to next under inner. Split that active tab onto the first tab, leaving a third tab to its right. The preview reads fallback at the outer level, leaves the stale active ID on the inner stack, and places the first tab's prospective split. The store resolves the inner settings and selects the third tab on commit.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: preview detects the wrapped stack but discards its config projection
- confidence: sure

## An incoming tab preview ignores show-dropped on a wrapped stack
- where: src/layout-node-adapter.ts:704 (runStrategyWithOptions)
- scenario: Drag a normal tab into a floating strategy wrapping a stack configured with inner: { show: 'dropped', activeId: existingTab }. The preview keeps the existing tab selected and the arriving tab can be absent from placements. The move reads inner.show and activates the arrival.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: arrival selection reads outer config while the store reads wrapped selection config
- confidence: sure

## A strip registered under a custom ID loses nested resize protection
- where: src/layout-node-adapter.ts:111 (isLayoutStrip)
- scenario: Register stripStrategy as row and use it for an outer row containing a nested strip with a resize-locked visible child. The outer row does not receive the nested lock, and its seam can change the locked child's dimensions. The same two strategies registered under strip propagate the lock and constrain the seam.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/wire.ts
- size: function
- cause: infers the layout implementation from the caller's registry key
- confidence: sure

## Headless layout filters can mutate the store during projection
- where: src/layout-node-adapter.ts:232 (projectContainerChildren)
- scenario: A host passes an includeChild callback that also hides a child when its app marks it unavailable. Through ContainerHost the policy guard refuses the write. Through the public runStrategyForContainer helper the same callback runs unguarded, commits the hide, and can still lay out the child from the previously collected visible records.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: public layout entry point bypasses the includeChild policy guard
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

<!-- done: 10 findings, files read: 13 -->
