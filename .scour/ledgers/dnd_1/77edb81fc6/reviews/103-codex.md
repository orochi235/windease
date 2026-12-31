## A hidden mirror masks the visible registration for the same drop target
- where: src/dnd/DragController.ts:674 (registerDropTarget)
- scenario: Register two rendered views of the same container, with the second inside a wrapper that toggles `display: none`. Hide that wrapper and drag over the first view. The second target's own display can still compute to `block`, so it remains present and supplies the merged bounds and intent. Its bounds are then null, leaving the first view unable to receive the drop. The available first layer should supply the offer.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: layer availability checks the target's own box but misses ancestor suppression
- confidence: sure

## A host-owned order change escapes a rolled-back enclosing transaction
- where: src/dnd/DragEngine/commit/apply.ts:168 (commitOrder)
- scenario: An app registers a child-order callback that sets UI state, then calls `engine.drop()` inside `store.transact` with another write that throws. Admission runs, the callback queues the accepted child order, and the gesture subsequently settles as canceled on rollback. The externally owned order still applies when the host renders. The host should only receive the order once the enclosing transaction stands.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, src/store/transaction.ts
- size: design
- cause: external handoff runs before outer transaction settlement
- confidence: sure

## A landing routed to a replacement container skips that container's admission
- where: src/dnd/DragEngine/accept/check.ts:182 (redirectedTo)
- scenario: A routing `land` hook parks the arriving pane in a holding container, replaces the inbox with a fresh container under the same ID, and moves the pane into the replacement. If the replacement has `accepts: false`, an insert can still commit. The original admission falls back to the old inbox's rules and the redirect check sees only the unchanged ID. The actual receiving container's rules should also apply.
- evidence: read
- severity: low
- size: function
- cause: redirect identity compared by ID alone
- confidence: sure

## A preview can combine one layer's old intent with another layer's current policy
- where: src/dnd/DragEngine/engine.ts:205 (previewOutcome)
- scenario: A target's top layer offers a split and the engine publishes its accepted hover. Before the next frame the layer's `present()` changes to false, revealing a lower layer that only offers insertion. A host reading or refreshing the preview in that interval gets a split trial under the lower layer's policies. Release samples the lower layer's insertion instead. The old preview should be discarded when the layer that supplied the intent stops supplying it.
- evidence: read
- severity: low
- size: function
- cause: preview validates the merged registration identity but keeps no effective-layer identity
- confidence: sure

## Lookups returning equivalent strategy objects defeat trial reuse
- where: src/dnd/DragEngine/accept/trial.ts:147 (trialFor)
- scenario: Supply a `getStrategy` that returns a freshly assembled strategy on each call, as the nested admission tests do with a spread of a base strategy. Rest over the same insertion seam in another container. Each sample misses the previous trial, and the landing preview immediately runs admission again for the same sample. The cache should share a trial when the strategy and tracked inputs are equivalent. The misses come from the strategy object in the key and strategy identity validation even when the natural-size reader agrees.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: strategy object identity stands in for stable admission inputs
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 5 findings, files read: 15 -->
