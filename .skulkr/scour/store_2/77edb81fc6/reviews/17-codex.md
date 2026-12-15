## A release listener can leave a move attached to a destroyed destination
- where: src/store/move/move-node.ts:92 (moveOne), src/store/move/move-nodes.ts:89 (moveNodes)
- scenario: Subscribe to the moving child's transit and destroy the destination with its lifecycle machine when the child enters releasing. Both paths validate the destination before announcing release, then insert into the destroyed container. The same destination is refused if it is already destroyed when the call starts.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: destination validation precedes a synchronous release observer
- confidence: sure

## Stack fallback ignores the displayed tab when the configured ID is stale
- where: src/store/move/settle.ts:193 (fallback), src/store/move/move-nodes.ts:223 (moveNodes)
- scenario: Display a stack with child order A, B, C and activeId A. Move A out with fallback unset, then set fallback to prev. The layout now displays B even though activeId remains A. Move B out or hide it. Layout falls back to C, but the store leaves activeId pointing at A. In a stack with more children, an observer or later insertion can change the displayed tab because fallback never commits its selection. The policy should treat the first visible tab as active when the configured ID does not resolve, as stack layout does.
- evidence: read
- severity: medium
- fix: src/store/fallback.ts, src/store/move/settle.ts, src/store/move/move-nodes.ts
- size: function
- cause: fallback tests the configured ID without resolving its visibility
- confidence: sure

## A target pin listener can see an out-of-range pin in the source
- where: src/store/move/move-node.ts:112 (moveOne), src/store/move/move-nodes.ts:139 (moveNodes)
- scenario: Source order is [A, B, C], with A pinned at 0 and C at 2. Move A to index 1 of a pin-enabled destination with one child. A's pin-change listener sees source order [B, C] while getPinnedIndex(C) still returns 2. The source pin is repaired only after the target listener returns. Both sides should have valid pins before either side announces a pin change.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/pins.ts
- size: function
- cause: repairs emit callbacks one container at a time
- confidence: sure

## An automatic unsplit can throw after the requested move has landed
- where: src/store/move/settle.ts:104 (coalesceParent)
- scenario: A root contains an autoUnsplit group with two children. Destroy the root through its lifecycle machine without unregistering it, then move one child to a live root. The move changes both parents and emits node.moved. Automatic unsplit then tries to move the survivor into the destroyed grandparent. The destination check throws, and the original caller receives an error after its move has already committed. The impossible automatic promotion should be skipped before it can fail the evacuation.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: line
- cause: autoUnsplit omits its promotion destination's lifecycle check
- confidence: sure

## Settling from a claim listener skips the destination's landing hook
- where: src/store/move/move-node.ts:118 (moveOne), src/store/move/move-nodes.ts:152 (moveNodes)
- scenario: Attach a ContainerHost with a land hook and subscribe to the node's transit machine. Have the claim subscriber send settle through that machine, as supported by its public send API. The idle transition happens before node.moved gives the host an arrival to track. The move's final settle is refused because the machine is already idle, so land never runs and the host retains the arrival until a later transition or teardown.
- evidence: read
- severity: low
- fix: src/store/move/transit.ts, src/container-host/wire.ts
- size: design
- cause: landing relies on an idle transition occurring strictly after the move event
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

<!-- done: 5 findings, files read: 11 -->
