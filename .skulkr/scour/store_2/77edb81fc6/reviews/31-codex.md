## Batch moves omit a committed transfer when an earlier departure hook moves a later pane again
- where: src/store/move/move-nodes.ts:162 (moveNodes)
- scenario: Batch-move A and B from S to T. A's custom S strategy departure hook calls store.moveNode(B, U), reading B's new parent T from truth. B has already been attached to T. The nested move emits T to U, but the outer loop sees that B is absent from T and never emits S to T. Observers receive a departure from T with no corresponding transfer into it, and S's listeners miss B's departure as a move. The already-performed transfer should be reported before the nested move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: committed move payloads are derived after earlier departure hooks mutate the tree
- confidence: sure

## Batch move can settle the transit machine of a replacement node
- where: src/store/move/move-nodes.ts:200 (moveNodes)
- scenario: A source departure hook unregisters an already transferred pane B, registers a new B with the same ID, and sends beginRelease on the new pane's transit machine. The outer batch settles the new pane's releasing machine even though it began its transfer on the old record. The replacement should retain its own transit state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: transit machine looked up by ID again after hooks
- confidence: sure

## Batch-moving a selected tab before it is shown skips the source stack fallback
- where: src/store/move/move-nodes.ts:211 (moveNodes)
- scenario: In an established stack with show set to dropped and fallback set to next, register a mounted tab B so its ID becomes activeId. Leave B mounted and move it away with moveNodes([B], other). The preselection ignores B since it was never visible, so the source retains activeId B, whereas moveNode runs departureSelection and clears or replaces that stale ID. Moving a batch should apply the same fallback to the selected tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: batch active-tab precheck omits the unshown named selection case
- confidence: sure

## Rehome teardown can destroy a replacement registered under the source ID
- where: src/store/lifecycle.ts:255 (unregisterNode)
- scenario: Call unregisterNode(S, { rehome: T }) on a container with one child and a custom depart hook. After the child has moved to T, the hook unregisters the now-empty S and registers a fresh container with ID S. The outer operation re-reads by ID and destroys the replacement, whose identity and locks were never part of the original removal request. Only the original S should be removed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: post-rehome removal checks ID without checking lifecycle identity
- confidence: sure

## Files read

src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts

<!-- done: 4 findings, files read: 11 -->
