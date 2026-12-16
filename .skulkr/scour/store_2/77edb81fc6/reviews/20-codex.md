## Destroying a pane from its hide successor policy can leave it focused
- where: src/store/lifecycle.ts:115 (registerSnapshotNode)
- scenario: Focus a visible pane, then hide it with a successor policy that calls the pane's public lifecycle machine's `send('destroy')` to make the close permanent and returns another visible pane. The nested destroy transition skips succession because the same ID is already departing. The outer succession sees that the pane is now destroyed instead of hidden and returns before blurring it. The destroyed pane remains focused and the returned successor is ignored.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: nested destruction is suppressed while the enclosing hide rejects the new state
- confidence: sure

## Reopening the departing pane during blur can suppress an actual focus handoff event
- where: src/store/focus/succession.ts:98 (succeedFocus)
- scenario: Hide focused pane A. Its blur listener shows A again and explicitly focuses visible pane B. The early restore branch returns because A is shown, the caller declines restoration because B already holds focus, and `focus.successor` is never emitted. If the blur listener focuses B without also reopening A, the same handoff is reported with `to: B`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: restoration shortcut ignores the focus already chosen by a blur observer
- confidence: sure

## Wrapping a background tab can override a selection reasserted during wrapper registration
- where: src/store/lifecycle.ts:280 (registerVisibleWrapper)
- scenario: In an established stack configured with `show: 'dropped'` and active tab A, split background tab B into a new wrapper. A `node.registered` listener for the wrapper calls `setActiveChild(stack, A)` to keep A on screen. Since the captured and current `activeId` values are both A, the delayed activation treats the selection as untouched and selects the wrapper. Normal registration and move arrival account for explicit writes that reassert the same selection.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: delayed activation compares the selected ID instead of tracking selection writes
- confidence: sure

## Dropped-tab activation overrides a selection made during the claiming transition
- where: src/store/move/move-node.ts:133 (moveOne)
- scenario: Move visible A into a stack with `show: 'dropped'` and two existing tabs B and C. A destination observer uses the transit `claiming` event, at which point A already belongs to the stack, to choose C with `setActiveChild`. Afterward the move captures that write as its baseline and activates A. The same explicit selection survives when made in `node.moved`. The batch path also captures the baseline after claiming.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: arrival selection guard is captured after observers have seen the completed parent links
- confidence: sure

## Moving one pane through the batch API can skip the source stack's fallback
- where: src/store/move/move-nodes.ts:240 (moveNodes)
- scenario: Move visible A out of a strip holding A, B and C in that order, with `fallback: 'next'` already in its config and no explicit active ID. A `node.moved` listener changes the source strategy to stack. `moveNode` resolves the resulting stack's fallback against the pre-removal slots and writes B as its active ID. `moveNodes([A], target)` never calls fallback because it cached the source's strip selection as undefined. Reordering C before B then changes the visible tab only in the batch case.
- evidence: read
- severity: low
- fix:
- size: function
- cause: batch fallback uses the strategy from before move observers ran
- confidence: sure

## A refused nested rehome can leave an unmount half applied
- where: src/store/lifecycle.ts:198 (unregisterNode)
- scenario: Unmount a declarative zone with two nested zones that each rehome an imperatively added pane to a different destination. Let the first transfer succeed. When the second pane enters transit `releasing`, its listener destroys the second destination through its lifecycle machine. The second `moveNodes` throws on destination revalidation. The first transfer stays committed and the enclosing zone is never removed, although React has already removed its binding.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent nested transfers can throw inside one non-rollback teardown
- confidence: sure

## Reordering a pinned grid pane can record two undo steps for one drop
- where: src/store/move/move-node.ts:36 (moveNode)
- scenario: In a grid with an index-based drop path, reorder a pane that holds a pin and a fixed cell. The drag commit passes `clearCell: true`. A host using the documented history pattern pushes truth snapshots on pin and placement changes. The reorder reports the new pin and order with the old cell still present, then reports the cell removal outside a transaction. Undo first restores an intermediate layout instead of restoring the pane's original order and cell together. The batch move brackets the equivalent reorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-parent move skips the history transaction even when it changes both order and placement
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts

<!-- done: 7 findings, files read: 7 -->
