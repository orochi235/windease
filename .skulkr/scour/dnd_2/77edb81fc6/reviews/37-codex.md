## The insertion-index module performs DOM queries and measurements in core
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: The React drop binding asks for a container's children. The core insertion-index module calls querySelectorAll and walks element ancestry. Its childRectsForContainer export also calls getBoundingClientRect. Those operations belong in a DOM adapter so the core module works over host-supplied geometry.
- evidence: read
- severity: medium
- size: design
- cause: DOM harvesting shares the core arithmetic module
- confidence: sure

## The paint-stack helper performs browser hit testing outside a DOM adapter
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: Two registered drop targets overlap at the same depth. Resolving the tie reads ownerDocument and shadow roots and calls elementsFromPoint from a module outside the designated DOM adapters.
- evidence: read
- severity: medium
- size: design
- cause: browser hit testing lives in an unmarked core module
- confidence: sure

## Controlled drop callbacks can commit half of a transfer
- where: src/dnd/controlledOrder.ts:143 (commitControlled)
- scenario: Both parents register controls that apply store updates. The destination callback throws and the source callback still runs in finally, so its store mutation commits even though the destination failed. Store listeners can also run after the first callback's mutation and before the second callback. The transaction contract places controlled order callbacks inside the same transaction.
- evidence: read
- severity: medium
- size: function
- cause: callback dispatch lacks a shared transaction
- confidence: sure

## Split wrapper selection keeps the source strategy from before the ID callback
- where: src/dnd/structuralDrop.ts:92 (dropSplit)
- scenario: The target requests a stack wrapper and the host's makeStackId callback adds the stack capability to the source with ensureContainer. Admission rechecks the new source, but wrapFor still sees the source's old record and creates another stack around a source that already has the requested strategy.
- evidence: read
- severity: medium
- size: line
- cause: stale source record across a host callback
- confidence: sure

## The controlled-drop replay example treats a settled index as a pre-removal index
- where: src/dnd/controlledOrder.ts:141 (commitControlled)
- scenario: Destination order is [G, A, B] and G is an auto-pruning group whose only child is S. Drag S to the destination's end. The callback gets toOrder [A, B, S]. Following README's example, moveNode(S, destination, toOrder.indexOf(S)) inserts at 2 in [G, A, B]. After G prunes, the result is [A, S, B], one slot before the requested drop. The callback needs a way to replay the original requested insertion before departure settles.
- evidence: read
- severity: medium
- fix: README.md
- size: design
- cause: one index is used for two different orders
- confidence: sure

## Tear and dock read the outer config of a wrapped stack
- where: src/dnd/DragEngine/tree.ts:57 (tearStrategyFor)
- scenario: A registered floatingStrategy(stackStrategy) uses its documented nested options, with inner: { tear: 'float' }, and is itself a child of a floating desktop. usesStackStrategy recognizes the stack, but the tear check reads only the outer config and treats a tab dragged onto the desktop as an ordinary drop. The same raw-config read in dockingFromFor skips float cleanup when docking into the wrapped stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: stack detection unwraps the strategy without unwrapping its options
- confidence: sure

## Paint order falls through a closed shadow root even when the target supplies its element
- where: src/dnd/paint-stack.ts:45 (topmostAt)
- scenario: A front drop target inside a closed shadow root overlaps an ordinary document target at the same depth. A host inside the root registers the actual target element. The helper finds its root through getRootNode, but the document hit is the shadow host and hit.shadowRoot is null for a closed root. It skips the front target and selects the target behind it.
- evidence: read
- severity: low
- size: function
- cause: shadow descent depends on the host's public shadowRoot property
- confidence: sure

## A split can use docking metadata from a wrapper configuration it no longer uses
- where: src/dnd/structuralDrop.ts:117 (dropSplit)
- scenario: A floating source is split onto a target whose drop.wrap is initially a tear-enabled stack. The host's makeStackId callback changes the wrapper config to disable tearing. The admission check sees the new config and approves the plain split, but the commit still uses the old from strategy and applies docking cleanup to the source under the new wrapper.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/drop.ts, src/dnd/DragEngine/tree.ts
- size: function
- cause: docking strategy and wrapper are resolved on opposite sides of the ID callback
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
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 8 findings, files read: 16 -->
