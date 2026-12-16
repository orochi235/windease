## A refused move can leave its source transit in claiming
- where: src/store/move/transit.ts:25 (releaseForMove)
- scenario: In a source's releasing subscriber, send its exposed transit machine beginClaim and destroy the destination through its lifecycle machine. The existing destination validation correctly refuses the move, but cleanup skips the now-claiming source. The source remains under its original parent and reports a claim in progress even though the move has ended. Raw transit sends and destruction of a target in a release listener are both exercised separately in the store tests.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: cleanup recognizes only the releasing state
- confidence: sure

## A nested pin edit can make a batch report an obsolete pin transition
- where: src/store/pins.ts:96 (stagePins)
- scenario: Pin A at 0 and B at 1, then use setChildOrder to swap them. In A's pinnedChanged listener, unpin B and then pin B at its current slot 0. B's listeners receive 0 to null and null to 0, followed by the outer batch's obsolete 1 to 0. The final index check cannot distinguish the original staged pin from a newer pin at the same index.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: deferred pin reports check the value without tracking which write produced it
- confidence: sure

## A same-slot nested reorder loses its newer cell assignment
- where: src/store/move/reorder.ts:97 (applyReorder)
- scenario: With throttling enabled, reorder an unpinned grid pane from index 0 to 1 with arrivalPlacement.cell set to column 1. In the parent's throttle.pending listener, reorder the same pane to index 1 with column 2. The nested call takes the same-index path and applies column 2 without replacing childOrder. The outer call still sees its own order array and overwrites the newer cell with column 1. A nested reorder that also changes the index already preserves the newer placement.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: arrival validation tracks order identity without tracking placement writes
- confidence: sure

## Container view exposes pending order ahead of the published tree
- where: src/store/reads.ts:45 (getContainerView)
- scenario: With notifyMs enabled, flush a tree with a pane in source A, then move it to B. Before the next publication, getContainerView(B).childOrder contains the pane while getChildren(B) is empty and getParent(pane) still returns A. The MoveNodes story uses the view as a useSyncExternalStore snapshot, so an unrelated render can show the new order while store-backed components still display the old tree. A snapshot reader needs a view that follows the same publication as the child records.
- evidence: read
- severity: low
- fix: src/store/store.ts
- size: design
- cause: the container selector reads the truth map
- confidence: sure

## Stack fallback can select a tab excluded by its host
- where: src/store/move/settle.ts:217 (fallback)
- scenario: A ContainerHost with includeChild excludes C from a stack ordered A, B, C, D. All four nodes are lifecycle-visible, D is active, and fallback is prev. Removing D sets activeId to C because the store only checks lifecycle visibility. The stack receives A and B, so it displays A instead of the nearest eligible previous tab B. The focus projection already filters the host's child set when working out fallback.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/move/move-nodes.ts
- size: function
- cause: fallback and layout use different child eligibility checks
- confidence: sure

## Cancelling a turn with another hint edit suppresses its frame event
- where: src/store/patches.ts:125 (setHints)
- scenario: Start a turn from 10 to 90 and tick until the rendered angle is 50. Reset it with setHints(id, { turn: 10, zoom: true }). As with resetting turn alone, the rendered angle changes without committing a different turn for history. With the additional hint, the store only emits node.hintsChanged for zoom and a turn.frame listener misses the reset to 10.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: a hint event and an uncommitted turn frame are treated as mutually exclusive
- confidence: sure

## Files read
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts

<!-- done: 6 findings, files read: 7 -->
