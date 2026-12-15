## A destination pin listener can read invalid source pin indexes
- where: src/store/move/move-node.ts:112 (moveOne), src/store/move/move-nodes.ts:139 (moveNodes)
- scenario: Move a pinned tab into a pin-enabled destination at an index different from its old pin. Leave another pinned tab at the end of the source so its old index is now outside the shortened order. The move installs both new orders and emits the arriving tab's pin change while the surviving source tab still reports its old index. A synchronous listener sees a pin outside its parent's order instead of a tree with both sides repaired.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/pins.ts
- size: design
- cause: destination pin changes are reported before source pin repair
- confidence: sure

## Stack departure fallback ignores the effective active tab when activeId is stale
- where: src/store/move/settle.ts:192 (fallback), src/store/move/move-nodes.ts:223 (moveNodes)
- scenario: A stack has children A, B, C and a stale activeId left from a tab closed before fallback was enabled. Its layout displays A. Set fallback to next and move A out. The store skips the fallback and leaves the stale ID. Reordering C ahead of B then switches the displayed tab to C. The departure should have selected B explicitly so reordering leaves B active.
- evidence: read
- severity: medium
- size: function
- cause: a configured ID is treated as active even if the stack cannot display it
- confidence: sure

## A plain move can split a strategy's arrival writes into a second undo step
- where: src/store/move/move-node.ts:33 (moveNode)
- scenario: With the documented event-based history wiring, move an ordinary pane between roots into an attached assigned pager currently showing page 1. The move emits node.moved before the settle transition runs the pager's land hook. The hook then emits node.placementChanged to write page 1. With no auto-pruning or auto-unsplitting source, neither event is inside a move transaction. A single undo can revert the page while leaving the pane in the destination. The landing placement should join the move's undo step as described in docs/concepts.md.
- evidence: read
- severity: medium
- size: function
- cause: the transaction is conditional on source coalescence
- confidence: sure

## Ordinary drop activation overwrites a destination selection made by a move listener
- where: src/store/move/move-node.ts:144 (moveOne), src/store/move/move-nodes.ts:233 (moveNodes)
- scenario: Use a stack with show: 'dropped' and an incoming tab C. A node.moved listener explicitly selects another resident tab B, for example to keep an editor visible while a tool tab moves into its stack. The delayed arrival selection replaces B with C. Explicit stack moves already preserve that listener's selection and registration stages its arrival selection before notifying listeners.
- evidence: read
- severity: medium
- size: function
- cause: ordinary drop activation has no guard for a newer selection
- confidence: sure

## A supported transit send can make a destination miss the landing hook
- where: src/store/move/transit.ts:6 (advanceTransit), src/store/move/move-node.ts:118 (moveOne), src/store/move/move-nodes.ts:152 (moveNodes)
- scenario: A consumer uses the public transit machine to settle an arrival from a claiming subscriber. Move a tab carrying page 0 into an assigned pager showing page 1. The idle transition fires before node.moved registers the arrival with ContainerHost. The store's later settle is refused because the machine is already idle. The pane stays on page 0 and can leave a stale arrival in the host that prevents later arrivals from landing. The structural move needs to complete its landing independently of an early idle transition.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: arrival completion depends on an unchecked public transition sequence
- confidence: sure

## Adding a pin at a new index reports the reorder before installing the pin
- where: src/store/pins.ts:46 (applyPin)
- scenario: Call setPinned(B, 0) in an unpinned order [A, B]. A synchronous node.reordered listener persisting the tree sees [B, A] with B still unpinned. A listener that explicitly unpins B at this point also loses that request when the outer setter installs the pin. Moving an already pinned child reports the reorder with the pin installed.
- evidence: read
- severity: medium
- fix: src/store/move/reorder.ts
- size: function
- cause: the initial pin is installed after the nested reorder reports
- confidence: sure

## An inactive group's automatic promotion steals the selected tab
- where: src/store/move/move-nodes.ts:179 (moveNodes)
- scenario: An outer stack with show: 'dropped' displays tab A and has an inactive autoUnsplit group G containing B and C. Move C to a different root. Unsplitting G promotes B into G's existing slot, but the promotion path calls showArrival and selects B. A should stay selected when the inactive slot is replaced. The promotion already has a dedicated callback for carrying over selection when G itself was selected.
- evidence: read
- severity: medium
- size: line
- cause: a slot replacement runs new-drop activation
- confidence: sure

## A container switched away from stack keeps changing its remembered active tab
- where: src/store/move/arrival-config.ts:11 (arrivalConfig)
- scenario: Start with tab A active in a stack configured with show: 'dropped'. Temporarily switch it to a strip with setStrategy, which preserves the config, then move B into the strip. The store writes activeId B even though the arrival is in a strip. Switching back to stack unexpectedly displays B. The stack-only arrival policy should only run while the container is a stack.
- evidence: read
- severity: low
- size: line
- cause: the ordinary drop branch omits the strategy check
- confidence: sure

## Files read

src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
<!-- done: 8 findings, files read: 11 -->
