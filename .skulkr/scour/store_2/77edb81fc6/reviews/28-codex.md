## Removing a preceding child can silently shift a pinned child's slot
- where: src/store/move/order.ts:35 (arrange)
- scenario: Start with [A, B, P] and P pinned at index 2. Move A to another container. P is clamped to index 1 in [B, P], but the event comparison uses the already-filtered [B, P], so no node.reordered reports P's documented slot change. Conversely, removing A from [A, P, B] reports P moving from index 0 to 1 even though it held index 1 throughout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal events use filtered indices
- confidence: sure

## Moving a floating child can switch the source's active tab
- where: src/store/move/move-node.ts:95 (moveOne)
- scenario: Attach a floating wrapper around a stack with children [A, B, F, C], activeId F and fallback 'prev'. Set F's placement.floating to true. The inner stack now shows A because F is on the floating layer. Moving F alone to another container makes fallback treat F as the departing active tab and select B. Moving the same child through moveNodes preserves A because it records whether F belonged to the source stack before transfer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source tab eligibility lost after reparenting
- confidence: sure

## A destroyed sibling makes auto-unsplit roll back a valid removal
- where: src/store/move/settle.ts:98 (coalesceParent)
- scenario: In an autoUnsplit group containing A and B, send B's registered lifecycle machine 'destroy', then unregister A or move A out. B's destroyed record remains a member until it is unregistered. The removal calls unsplit to promote B, but moveNodes rejects the destroyed source, so A's operation throws and rolls back. Automatic coalescence should account for an unavailable survivor and let A leave.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sole remaining record assumed movable
- confidence: sure

## A same-parent batch reorder can end an unrelated lifecycle dwell early
- where: src/store/move/move-nodes.ts:137 (moveNodes)
- scenario: Publish [A, B] under P with a lifecycle dwell of 100 ms, hide A, then call moveNodes([A], P, 1) before the hide publishes. The batch links P with A's pending lifecycle record even though it writes only P's order. P's structural dwell bypass then propagates to A and publishes the hide early. The equivalent reorderInParent(A, 1) publishes the order while A's hide keeps its dwell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural dwell bypass linked to an unchanged child record
- confidence: sure

## Moving the focused pane under a hidden container leaves focus on an invisible pane
- where: src/store/move/settle.ts:48 (settle)
- scenario: Focus A while it is visible under one root, hide a separate destination container H, then move A into H. The transfer retains focusedId A and remembers A under H even though the same pane cannot acquire focus there and hiding H after the move would run focus succession. The focused pane should lose focus when the move puts it under a hidden ancestor.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: move settlement remembers focus without checking destination visibility
- confidence: sure

## Rehome teardown can cascade through a destroyed child and remove a destroy-locked grandchild
- where: src/store/lifecycle.ts:157 (unregisterNode)
- scenario: Parent P contains group G, which contains a live pane A with lock.destroy. Send G's lifecycle machine 'destroy' directly, which leaves G and A registered. Then call unregisterNode(P, { rehome: destination }) without force. The rehome filters out G, skips the subtree lock check, and cascades through G to remove A. Since G's branch is still going to be destroyed, A's lock should block the removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock preflight assumes every child branch will rehome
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

<!-- done: 6 findings, files read: 10 -->
