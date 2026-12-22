## An undefined intent suppresses the registration's insertion index
- where: src/dnd/DragEngine/targets.ts:221 (candidateFor)
- scenario: A target registers a split resolver that returns a split at an edge and undefined elsewhere, alongside a midpoint getInsertionIndex resolver. In the middle, the split resolver gives no intent and the index resolver is skipped. The engine appends instead of using the seam the target supplied. DropTarget documents that the intent takes precedence, but there is no intent at this point.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: line
- cause: resolver presence is used in place of a resolved intent
- confidence: sure

## A pending incumbent is counted in the settled seam before it is drawn
- where: src/dnd/DragEngine/landing.ts:103 (renderedSeam)
- scenario: With a throttled store, the destination still draws [a, b] while truth already contains [q, a, b] and q is visible only in truth. Drop p on the destination while its land hook moves p between q and a, so the trial order is [q, p, a, b]. The settled seam is reported as 1 even though p goes before a in the published row, at seam 0. The fallback that correctly counts a survivor promoted by the drop also counts q, which was already an incumbent before the drop and still has no drawn slot.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/landing.ts
- size: function
- cause: published membership is used to distinguish incumbents from drop arrivals
- confidence: sure

## Headless drops can treat a custom drawing strategy as a built-in stack
- where: src/dnd/DragEngine/tree.ts:71 (stackArrangementFor)
- scenario: A headless DragEngine supplies a custom strategy under the built-in stack ID. The strategy draws multiple children and implements shownChildren, but declares no stack arrangement. drawingStrategyFor recognizes it as the drawing strategy. stackArrangementFor discards it before lookup, so the resolver falls back to the built-in stack. The branch check can consequently refuse a drawn nested target as an inactive tab, and wraps can plan to add a pane to the existing parent instead of creating the requested stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts, src/dnd/DragEngine/branch.ts
- size: function
- cause: filtering the supplied drawing strategy before built-in fallback
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts
<!-- done: 3 findings, files read: 18 -->
