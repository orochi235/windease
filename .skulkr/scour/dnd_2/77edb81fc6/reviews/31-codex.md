## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: A host calls the public childRectsForContainer helper. The core insertionIndex module queries descendant elements, reads their attributes and parents, and measures them with getBoundingClientRect. These reads belong in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/Container.tsx
- size: function
- cause: DOM harvesting lives beside pure index arithmetic
- confidence: sure

## Adding a presence probe drops inherited geometry from a target layer
- where: src/dnd/DragEngine/targets.ts:66 (mergedTarget)
- scenario: A headless host registers an inner target with depth 2, then adds a policy layer on the same ID with the same bounds and no depth. An enclosing target has depth 1. The inner target wins until its policy layer supplies present: () => true. The merge then drops the inherited depth, so the enclosing target claims the same pointer position. A true presence probe should preserve omitted fields under the documented layer merge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presence-aware merge replaces the entire geometry layer
- confidence: sure

## An existing stack can gain tear support during drop and keep the incoming tab's float metadata
- where: src/dnd/structuralDrop.ts:59 (dropStack)
- scenario: Drop a floating pane onto a tab of an existing stack with tear disabled. A transaction.begin listener enables tear on that stack, for example by applying the host's pending config. The commit admission check now projects docking and accepts it, but dropStack captured no dock plan before the transaction. The existing-stack branch of stackNodes just moves the pane, leaving its float placement, saved size and old parent's float state in place.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: docking decision captured before live admission
- confidence: sure

## A split wrapper ID callback can redirect an admitted split to a different parent
- where: src/dnd/structuralDrop.ts:157 (dropSplit)
- scenario: Enable drop.wrap and supply makeStackId that synchronously moves the onto-pane to another unlocked container while allocating its ID. The destination and acceptance checks have already run against the original parent. splitInto resolves the pane's new parent and splits it there, using the original parent's inherited config, even if the new parent has accepts: false. The drop should stay bound to the admitted parent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: host callback after the final destination check
- confidence: sure

## A ceding stack can turn its explicit rejection into an enclosing split
- where: src/dnd/DragEngine/targets.ts:117 (hitTargetAt)
- scenario: Put a stack inside a strip with splitOnDrop enabled and give the stack a custom dropIntent that returns { kind: 'reject' } over a protected part of its body. The React stack still cedes points over its shown pane. If the strip resolves a split at that point, the hit test gives it the hover and the drop can restructure the tree. The explicit rejection should refuse the point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handoff only protects split intents
- confidence: sure

## Rejection tracing retains every distinct dynamic refusal for the drag
- where: src/dnd/reject-trace.ts:10 (traceReject)
- scenario: Enable dnd tracing and drag a tear-enabled tab over a custom floating strategy whose place hook refuses unsupported positions with an error containing the attempted coordinates. Each new position inserts another full error string into the deduplication set. There is no size bound, and canceling retains the set until another drag begins.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: unbounded deduplication by rendered diagnostic
- confidence: sure

## A same-parent split bypasses the visible-child maximum
- where: src/dnd/acceptsConfig.ts:55 (acceptsConfigAdmits)
- scenario: A strip already holds five visible panes, and the host lowers accepts.max to two. Drag one pane onto another's split band in that strip. A split leaves four visible children at the destination and passes accepts.max because the source already belongs to the strip. The documented exemption applies to reorders, while this gesture replaces the onto-pane with a group.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: same-parent status is used as a proxy for reordering
- confidence: sure

## Files read
src/dnd/DragEngine/index.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 7 findings, files read: 15 -->
