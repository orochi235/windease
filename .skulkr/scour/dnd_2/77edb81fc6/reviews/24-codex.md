## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: The React drop adapter measures a container → the core insertion-index module queries descendants and reads their bounding rectangles. These DOM reads belong in an adapter, with the core taking measured geometry.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: DOM harvesting lives beside core seam arithmetic
- confidence: sure

## Rejection trace deduplication is shared across simultaneous drags
- where: src/dnd/reject-trace.ts:3 (traceReject)
- scenario: Enable DnD tracing and run two independent DragEngines with the same target IDs, as two separate stores can do. Start both drags and hover each target locked on accept → the first engine's rejection suppresses the second engine's first rejection. Starting a third drag also clears deduplication for both ongoing drags.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/types.ts, src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/intent.ts, src/dnd/acceptsConfig.ts
- size: design
- cause: module-wide cache with a per-drag reset
- confidence: sure

## An overridden stack resolver can keep ceding its hover to the parent
- where: src/dnd/DragEngine/targets.ts:17 (mergedTarget)
- scenario: A React stack registers its default resolver and cedes over its body. A headless target layer for the same ID supplies a custom resolver returning a cell or insert across that body → the inherited cedes callback still consults the original resolver and gives the hover to an enclosing split target, bypassing the winning layer's answer.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: ceding callback closes over the displaced resolver
- confidence: sure

## A structural drop can commit after the destination starts refusing drops
- where: src/dnd/structuralDrop.ts:119 (dropSplit and dropStack)
- scenario: An accepted split opens the `splitDrop` transaction. A synchronous `transaction.begin` observer updates the destination config to `accepts: false`, for example when switching the workspace to read-only mode → the identity check still passes and the split goes ahead. A stack drop has the same gap. The insert-dock path rechecks the current drop policy after the same transaction boundary.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/store/wrap.ts
- size: design
- cause: post-begin guard checks identity without rechecking acceptance
- confidence: sure

## A wrapped split uses the drop settings from before its transaction starts
- where: src/dnd/structuralDrop.ts:88 (dropSplit)
- scenario: A synchronous `transaction.begin` observer switches the destination's `drop.wrap` from a stack to a strip, while its strategy and node identity stay the same → the incoming pane still gets a stack wrapper and the newly created split inherits the superseded drop config. The wrapper and inherited settings should come from the live destination when the split commits.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: wrapper and inherited config are captured ahead of live validation
- confidence: sure

## Structural docking can release the same floating child twice
- where: src/dnd/structuralDrop.ts:34 (dropStack and dropSplit)
- scenario: A hosted floating strategy keeps a count of floating children in state and its release hook decrements it. Drop a float carrying the strategy's placement keys onto a pane to create a tear-enabled stack → `stackNodes` releases it through `prepareFloatWrap`, then `dropStack` releases it again through `prepareDock`. A split with a tear-enabled stack wrapper does the same. The second release observes the already-updated state and decrements it again.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/tear.ts
- size: design
- cause: the structural wrapper and gesture each own departure cleanup
- confidence: sure

## Controlled callbacks can assign the same surviving pane to two parents
- where: src/dnd/controlledOrder.ts:94 (commitControlled)
- scenario: A controlled strip holds a controlled auto-unsplitting group G with children A and B. Drag A from G into the strip → the strip's proposed order promotes B into G's former slot, but G's proposed order still contains B. Applying both callbacks as documented assigns B twice. The engine must either offer a consistent coalesced change or reject the drop when it cannot express the removal of G.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: destination projection accounts for unsplit while the source callback accounts only for the dragged child
- confidence: sure

## A registered descendant remains a drop target after its ancestor hides
- where: src/dnd/DragEngine/targets.ts:70 (hitTargetAt)
- scenario: A canvas host registers bounds for a nested drop container and hides the enclosing group without unregistering the descendant. The descendant's own lifecycle and bounds stay unchanged → hovering its former box can accept and commit a drop into a subtree the host has hidden.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: hit-testing checks only the registered node's lifecycle
- confidence: sure

## The hover keeps a pre-prune seam when no child is pinned
- where: src/dnd/DragEngine/tree.ts:134 (landingPreviewFor)
- scenario: A strip contains an auto-pruning group G followed by pane B, and G contains only A. Drag A to the strip's trailing seam → the hover reports index 2, but the drop removes G and leaves [B, A], with A at visible index 1. The same hover helper accounts for G's removal when a pin is present, so a headless insertion marker gets different seam semantics depending on pinning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the no-pins fast path bypasses departure settlement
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

<!-- done: 9 findings, files read: 15 -->
