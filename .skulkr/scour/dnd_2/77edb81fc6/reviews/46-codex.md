## Child insertion geometry reads the DOM outside the adapter boundary
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer, childRectsForContainer)
- scenario: Rendering a container or resolving a pointer drop invokes the child harvester, which uses selectors, DOM ancestry and bounding rects from a core module that also contains pure insertion math. The project requires DOM reads to live in a React binding or a DOM adapter.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvester colocated with insertion math
- confidence: sure

## Paint-order tie-breaking reads the DOM outside the adapter boundary
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: Dragging over overlapping same-depth targets calls topmostAt through the controller, which reads browser hit testing and shadow roots from a core module outside the designated DOM adapter boundary.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: paint hit testing lives outside a DOM adapter
- confidence: sure

## A registered container on another assigned page is still a drop target
- where: src/dnd/DragEngine/tree.ts:35 (dropBranchVisible)
- scenario: Use a headless pageStrategy(stackStrategy) with page 0 showing and a nested container tab assigned to page 1. Give that nested container registered bounds. Its parent resolves to a stack, but stack.includes(child) returns false because the tab is off-page, so the visibility check skips it and the invisible tab can win the hit-test and receive the drop.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: off-page tabs and children outside the tiled strategy share the same membership result
- confidence: sure

## Hit-testing inside an assigned-page stack repeatedly scans all sibling tabs
- where: src/dnd/DragEngine/tree.ts:38 (dropBranchVisible)
- scenario: Drag over a nested destination on a stack with many tabs across assigned pages. Checking visibility calls stack.includes once per visible sibling. For assigned pages, every call rebuilds and filters the entire sibling list, so each pointer sample does quadratic work to decide which tab is shown.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: single-child membership check called for each sibling instead of using the batch projection
- confidence: sure

## Stack planning can classify an overridden headless strategy as the built-in
- where: src/dnd/DragEngine/tree.ts:182 (wraps)
- scenario: Supply DragEngine.getStrategy that resolves the key stack to a different strategy, such as stripStrategy, for a headless container that has not rendered yet. dropStackSelection uses the supplied strategy, but wraps sees the built-in fallback from layoutStrategyFor and skips recording the supplied strategy. A stack intent onto a normal strip child then joins the existing parent as a tab operation instead of creating the requested stack, and its acceptance checks use the wrong drop shape.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/wrap.ts
- size: function
- cause: built-in fallback treated as an already resolved host strategy
- confidence: sure

## A valid hand preview can give its split and source wrapper the same ID
- where: src/dnd/hand-preview.ts:85 (tryHandPreview)
- scenario: Set a split preview with wrapperId stack-1 on a destination with drop.wrap configured to wrap the incoming pane. With stack-1 free in the store, the split takes that explicit ID and the default stack ID maker returns stack-1 for the source wrapper too. splitInto rejects the duplicate and the preview disappears even though the caller named a free ID.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: wrapper ID allocation checks the store but misses the other ID reserved for the same plan
- confidence: sure

## The first controlled drop callback can change the second callback's proposed transfer
- where: src/dnd/controlledOrder.ts:101 (commitControlled)
- scenario: Move a child between two controlled parents. The destination callback sorts the writable change.toOrder array in place while preparing its own update. The source callback then receives that modified array instead of the settled order calculated by the trial. The same aliasing applies to the cell payload and scalar fields.
- evidence: read
- severity: low
- size: function
- cause: mutable transfer metadata shared across independent callbacks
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

<!-- done: 7 findings, files read: 18 -->
