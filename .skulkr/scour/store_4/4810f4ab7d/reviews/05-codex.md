## A second pane release can leave a split or stack half-built
- where: src/store/wrap.ts:531 (moveIntoWrapper)
- scenario: Subscribe to the source pane's transit `releasing` event and send `destroy` to the new wrapper's lifecycle there, using the same lifecycle API supported by registration observers. Call `splitInto` with `edge: 'end'` or `stackNodes` on two sibling panes. The target has already moved into the wrapper when the source starts releasing. Destination validation then throws, leaving the target under a destroyed wrapper and the source in its old parent. A destination rejection should leave both panes in their original slots.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/transit.ts
- size: design
- cause: sequential moves expose an invalidation point after the first pane has landed
- confidence: sure

## Replacing a selected tab loses its selection under an aliased stack strategy
- where: src/store/wrap.ts:570 (transferWrappedSelection)
- scenario: Register `stackStrategy` as `inspector-tabs` in a `ContainerHost`, with visible children `[first, selected]`, `activeId: selected`, and `fallback: 'first'`. Split an external pane onto `selected`. The wrapper takes its slot, but selection is skipped because the ID is not literally `stack`. The departure fallback recognizes the alias, clears `activeId`, and displays `first` instead of the replacement in the selected slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection transfer uses a literal strategy ID while fallback resolves the attached strategy
- confidence: sure

## A container view exposes a new child order alongside old published placements
- where: src/store/store.ts:244 (getContainerView)
- scenario: With `notifyMs` throttling, show two grid children, give the first a fixed cell, and flush. Reorder that child to the second slot. Before the notification, `getContainerView(parent).childOrder` already shows the new order, while `getNode(first)` still has its old cell. The store's order-and-cell publication contract pairs those changes, and the throttle regression test itself combines these two selectors. This read should expose a consistent version, with an explicit truth read available to imperative callers such as unsplit planning.
- evidence: read
- severity: medium
- fix: src/store/reads.ts, src/split.ts, src/react/dnd/useStack.ts
- size: design
- cause: container view implicitly reads truth while neighboring presentation selectors read publication
- confidence: sure

## Clearing a new stack's selection during a move is overwritten by auto-selection
- where: src/store/wrap.ts:260 (stackNodes)
- scenario: Stack two visible siblings with no `activeId` configured. On the source pane's `node.moved` event call `updateContainerConfig(wrapper, { activeId: undefined })` to keep the first tab active. The existing-stack move detects this explicit selection write, even though its value is unchanged. The new-stack path compares only the `activeId` value, sees `undefined` on both sides, and selects the source instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: value comparison misses the selection write tracked by the arrival guard
- confidence: sure

## Stacking onto an aliased stack creates a nested stack instead of appending a tab
- where: src/store/wrap.ts:181 (stackNodes)
- scenario: Register `stackStrategy` under `inspector-tabs` in an attached `ContainerHost`. Stack an external pane onto an existing tab. The store's layout and fallback code recognize the parent as a stack, but the operation wraps the tab and source in a second stack. The outer tab count remains unchanged instead of gaining and selecting the source as a sibling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: existing-stack detection and destination validation require the spelling `stack`
- confidence: sure

## The placement getter lets a caller put a pin outside its held slot
- where: src/store/store.ts:340 (getPlacement)
- scenario: Pin the first child in a three-pane row, then write `store.getPlacement(first).pinned = 2` using the getter's declared mutable return type. `getPinnedIndex(first)` reports 2 while the child stays at index 0. The write bypasses the parent's arrange lock, pin routing, and change notification. The getter should expose a read-only view so callers use `setPinned` to change the slot.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutable return type exposes the live placement bag
- confidence: sure

## Stacking into an existing stack still moves the pane after that stack changes strategy
- where: src/store/wrap.ts:190 (stackNodes)
- scenario: A host listens for the source pane entering transit `releasing` and switches the destination from `stack` to `strip` with `setStrategy`. `stackNodes` checks the stack before starting transit. The move rechecks only whether the destination is a live container, then inserts the source into the strip and skips tab activation. The stack operation should reject a destination that changed strategies before the links were written.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: the stack destination guard runs before release observers
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 7 findings, files read: 3 -->
