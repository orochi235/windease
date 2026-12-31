## A rehome can cascade-destroy the children it just moved to safety
- where: src/store/lifecycle.ts:302 (unregisterNode)
- scenario: Put group A and destination group B under the same root. Give A stored strategy state and attach a strategy whose depart hook moves B under A when pane P leaves. Call unregisterNode(A, { rehome: B }). The preflight passes, P moves into B, and the hook can move B under A because A has yet to be marked as departing. The subsequent cascade destroys A, B, and P. The operation should protect the destination from entering the outgoing branch or roll back if that destination becomes part of the cascade.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rehome target checked only before departure hooks
- confidence: sure

## Auto-unsplit can override a destination stack's show-dropped policy
- where: src/store/move/move-node.ts:150 (moveOne)
- scenario: Attach stackStrategy to stack S with show: 'dropped' and activeId: G. G is a visible autoUnsplit group with two visible children P and Q. Move P directly into S. Source settlement promotes Q into G's slot and the stack's renameChild hook writes activeId: Q. That automatic write invalidates the arrival's selection check, so S shows Q instead of P. The same happens through moveNodes([P], S).
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/container.ts, src/store/replace-slot.ts
- size: design
- cause: automatic slot renaming invalidates the same selection token as an explicit tab choice
- confidence: sure

## A pending float can apply a strategy after its destination switches to flow
- where: src/store/installation.ts:59 (captureContainerStrategy)
- scenario: Float a pane out of a container with an attached depart hook and stored strategy state. Have that hook call setHints on the destination with { render: 'flow' }. Flow disables the destination's strategy while leaving its strategyId and installation tokens intact. The captured guard still returns true, letting floatNode call the old float hook and commit its placement and state into the flow container. The guarded float should reject the now inactive strategy and roll back.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: installation guard misses a change in render mode
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/installation.ts
src/store/lifecycle.ts
src/store/locks.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 3 findings, files read: 10 -->
