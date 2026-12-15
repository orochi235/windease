## A destination pin event exposes broken source pins during a move
- where: src/store/move/move-node.ts:112 (moveOne), src/store/move/move-nodes.ts:139 (moveNodes)
- scenario: Move M, pinned at 0, from [M, A, P] into a parent that disallows pinning. P is pinned at 2. The synchronous event clearing M's pin exposes the source order [A, P] with P still reporting pin 2. A pin observer that reads or arranges the source sees an out-of-range slot. All affected orders and pins should agree before the first pin event.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/pins.ts
- size: design
- cause: each parent emits pin notifications before other parents finish staging
- confidence: sure

## A release listener can leave a pane under a destroyed destination
- where: src/store/move/move-node.ts:92 (moveOne), src/store/move/move-nodes.ts:85 (moveNodes)
- scenario: Retain the target node's lifecycle machine and send destroy from the moving pane's releasing observer. The target passes validation before the observer runs and remains registered after its machine reaches destroyed. The move then removes the pane from its live source and inserts it under the destroyed target. The move should refuse that destination before changing either parent link and settle any releasing transit.
- evidence: read
- severity: medium
- fix: src/store/move/transit.ts
- size: function
- cause: target lifetime only validated before release observers
- confidence: sure

## Settling transit from a claiming observer skips the destination strategy's landing hook
- where: src/store/move/move-node.ts:118 (moveOne), src/store/move/move-nodes.ts:152 (moveNodes)
- scenario: An app subscribes to the public transit machine and sends settle when it sees claiming. The store emits the idle transition before node.moved. A destination ContainerHost starts tracking the pane only on node.moved and never gets its idle edge, so its land hook skips this arrival and subsequent arrivals accumulate behind it. An assigned page can therefore retain its old placement.page. Landing needs a completion signal after the move is announced.
- evidence: read
- severity: medium
- fix: src/store/move/transit.ts, src/container-host/wire.ts
- size: design
- cause: move completion inferred from an independently writable transit machine
- confidence: sure

## An automatic unsplit can throw after the initiating move has committed
- where: src/store/move/settle.ts:104 (coalesceParent)
- scenario: A group with autoUnsplit has two children under a retained destroyed parent, a state reachable through the public lifecycle machine. Move one child to a live root. The move rewrites both links and emits node.moved, then automatic unsplit tries to move the survivor into the destroyed grandparent. assertMoveTarget throws and the caller receives a failure even though the pane already moved. Skip promotion into a destroyed grandparent and let the accepted move finish.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: automatic unsplit checks locks but omits the promotion target's lifetime
- confidence: sure

## A stale active ID disables fallback for the tab the stack actually shows
- where: src/store/move/settle.ts:193 (fallback), src/store/move/move-nodes.ts:223 (moveNodes)
- scenario: Start with visible stack children [A, B, C, D], B pinned at index 1, and { activeId: 'old-tab', fallback: 'next' }. The stack shows A because old-tab is absent. Move A out. Source pin repair produces [C, B, D] and the stale ID prevents fallback from selecting B, A's next visible neighbor in the original order. The stack now shows C. Departure fallback should resolve the same effective active child as the layout.
- evidence: read
- severity: medium
- fix: src/store/fallback.ts, src/layout/stack.ts
- size: function
- cause: fallback compares the raw activeId while layout resolves missing selections
- confidence: sure

## Hiding an arriving tab can suppress fallback in its old stack
- where: src/store/move/move-node.ts:136 (moveOne), src/store/move/move-nodes.ts:223 (moveNodes)
- scenario: A stack with fallback: 'next' has visible children [A, B, C, D], B pinned at 1, and no explicit activeId, so A is shown. A node.moved listener hides A in its new parent. The source pin repair yields [C, B, D]. Fallback checks visibility after the listener ran and no longer treats A as the former active tab, so C shows instead of B, A's next visible neighbor before departure.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: source selection reconstructed from post-arrival lifecycle state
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

<!-- done: 6 findings, files read: 11 -->
