## Moving a floating pane can change the active tab in its source
- where: src/store/move/move-node.ts:95 (moveOne)
- scenario: A floating strategy wraps a stack with order [A, B, C], fallback next and activeId B left over from before B was floated. The stack displays A. Moving floating B to another parent with moveNode selects C even though A never departed. The same single-item transfer through moveNodes checks whether B was a tab before detaching it and leaves A displayed.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: source stack membership checked after transfer
- confidence: sure

## Source reorder events use indexes from an order that never existed in the store
- where: src/store/move/order.ts:34 (arrange)
- scenario: Start with source order [A, B, P] and P pinned at 2. Move A out. P shifts to 1 but the operation emits no reorder for P because both filtered orders are [B, P]. With source order [A, P, B] and P pinned at 1, the same move instead emits P reordered from 0 to 1 even though P stayed at 1.
- evidence: read
- severity: medium
- size: function
- cause: old indexes computed after filtering removed children
- confidence: sure

## A batch can skip an original source's departure hook for a child moved again
- where: src/store/move/move-nodes.ts:168 (moveNodes)
- scenario: Move A and B from S to T in a batch. S has a custom depart hook that clears state for each departing child and redirects B to U when A departs. The batch has already moved both children to T before calling A's hook. The redirect runs T's departure for B. When the batch reaches B it sees that B is no longer in T and skips the original S-to-T event and S's departure for B, leaving S's state for B behind.
- evidence: read
- severity: medium
- size: function
- cause: source departure conditioned on continuing destination membership
- confidence: sure

## A cascade can leave a newly registered child orphaned
- where: src/store/lifecycle.ts:327 (unregisterSubtree)
- scenario: A group G has one child A and a custom depart hook that registers a replacement child under G when A leaves. Unregister G. A's departure hook runs while G is still eligible to receive registrations. The cascade then removes G using its earlier descendant list, leaving the replacement registered with parentId G and no parent record. The teardown should reject arrivals into G during the cascade or account for them before removing G.
- evidence: read
- severity: high
- size: design
- cause: descendant list frozen while departure hooks can still change the subtree
- confidence: sure

## Automatic unsplit suppresses coalescing for unrelated removals
- where: src/store/move/settle.ts:74 (coalesceParent)
- scenario: A removal automatically unsplits G, moving its remaining child into the parent. That parent's land hook unregisters the last child of a separate autoPrune group H. The nested removal commits, but H's coalescing returns immediately because G is coalescing. The original settle pass has no record of H, so H stays registered and empty.
- evidence: read
- severity: medium
- fix: src/store/core.ts, src/store/lifecycle.ts
- size: design
- cause: store-wide recursion guard drops independent coalescing requests
- confidence: sure


## Moving a focused pane into a hidden container leaves focus on an invisible pane
- where: src/store/move/settle.ts:44 (settle)
- scenario: Focus pane A in a visible container, then move A into a container the host already hid. Both move APIs keep A focused and record it in the destination's focus memory. Calling focusNode on A in the resulting tree would refuse it, and serializing and hydrating that tree drops the focus because restoreFocus also refuses it. The transfer should reconcile focus when its new ancestry makes the pane ineligible.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: transfer updates focus ancestry without checking focus eligibility
- confidence: sure

## A raw-destroyed child can block removal of its live sibling
- where: src/store/move/settle.ts:84 (coalesceParent)
- scenario: G is an autoUnsplit group with live children A and B. Destroy B through its lifecycle machine, which leaves a destroyed record in G's childOrder. Move A to another container or unregister A. The incidental autoUnsplit tries to promote B, the move source check rejects the destroyed node, and the error rolls back A's otherwise valid operation. The dead child should not make removing its live sibling fail.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: sole child counted as promotable without checking lifecycle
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

<!-- done: 7 findings, files read: 10 -->
