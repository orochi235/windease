## Insertion-index core also reads live DOM geometry
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: React resolves a drop seam by calling the helpers alongside the core midpoint calculation → the ordinary core file queries live elements, walks their ancestry, and measures their client boxes. The DOM reads belong in an adapter, with plain rectangles passed to the core.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, callers of childElementsForContainer and childRectsForContainer
- size: design
- cause: DOM harvesting and pure insertion arithmetic share the core module
- confidence: sure

## Paint stack hit-testing reads the DOM from a core module
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: Two React drop targets overlap at equal depth → the hit-test helper queries DOM ancestry, shadow roots and elementsFromPoint from a core file. The DOM reads belong in an adapter behind the host's topmost callback.
- evidence: read
- severity: medium
- fix: src/dnd/paint-stack-dom.ts, callers of topmostAt
- size: function
- cause: DOM hit-test implementation lives outside the adapter boundary
- confidence: sure

## A tear-enabled composite stack treats its floating windows as tabs
- where: src/dnd/DragEngine/tree.ts:65 (tearStrategyFor)
- scenario: A floating strategy wraps a tear-enabled stack inside a floating desktop. Drag a window already floating in the inner container onto the desktop → the engine offers a tab tear and places it using tab tear geometry. The stack selection excludes the window, so this should follow the ordinary drop resolver.
- evidence: read
- severity: medium
- size: function
- cause: checks the stack's tear setting without testing whether the stack includes the source
- confidence: sure

## A long-lived hand preview retains every distinct tried drop
- where: src/dnd/hand-preview.ts:85 (tryHandPreview)
- scenario: A ContainerHost keeps a split preview active while a layout editor updates its proposed gap or padding on each input sample. With the store unchanged, each distinct split config produces a new trial key and retains its outcome and tree reader. The host clears this cache when the preview is removed, so a persistent preview keeps growing for as long as it is used.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/container-host/compute.ts
- size: function
- cause: unbounded map keyed by preview plan within one store version
- confidence: sure

## Controlled order callbacks can get a different order from the accepted trial
- where: src/dnd/controlledOrder.ts:130 (commitControlled)
- scenario: A destination strategy's documented land hook uses store.setChildOrder to alphabetize arriving tabs. Drop Z before A in that destination → the trial runs the hook and previews [A, Z]. With an order control registered, its callback receives the separately spliced [Z, A], while an uncontrolled drop leaves [A, Z].
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: controlled commit reconstructs the order instead of reading the accepted trial
- confidence: sure

## A split-created stack under a registered alias inherits the source's floated size
- where: src/dnd/DragEngine/tree.ts:98 (splitDockingFrom)
- scenario: Register stackStrategy under a custom ID such as editor-tabs and set drop.wrap to that ID with tear: 'float'. Split-drop a pane whose preferred width before floating was 240 and whose float operation set it to 480 → the generic split cleanup restores the pane to 240, but by then the new stack has inherited 480. Using the built-in stack ID projects the restored 240 into the wrapper before the split.
- evidence: read
- severity: medium
- size: function
- cause: docking classifies the wrapper by literal strategy ID
- confidence: sure

## Hand-set previews append when the cursor specifies a leading slot
- where: src/dnd/hand-preview.ts:37 (hoverFor)
- scenario: Set a strip ContainerHost's preview for a pane arriving from another parent with cursor.x over the leading edge and omit the optional insertIndex. LayoutPreview documents that the cursor chooses the slot in this case. hoverFor drops the cursor from the candidate and the trial appends the pane at the trailing edge.
- evidence: read
- severity: medium
- size: design
- cause: the hand-preview planner translates only explicit insertion indexes
- confidence: sure

## Two drop targets sharing a painted element reverse the registration tie-break
- where: src/dnd/paint-stack.ts:25 (topmostAt)
- scenario: A host calls registerDropTarget for two logical destinations on the same DOM element, with equal depth. Both have the same painted surface, but the owner map overwrites the first ID with the second, so the second destination takes the drop. Equal paint order should preserve the engine's first-registration fallback.
- evidence: read
- severity: low
- size: line
- cause: the element-to-owner map keeps the last candidate
- confidence: sure

## A hand preview keeps the landing result from before a resize
- where: src/dnd/hand-preview.ts:85 (tryHandPreview)
- scenario: An attached strategy's land hook uses its supplied container width to choose the incoming pane's placement size. Keep a hand-set insert preview active while resizing the host across that threshold → the layout uses the new viewport but the incoming pane retains the placement from the old landing trial. A fresh drop would run land with the new width.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: trial cache key omits the measured inputs used by landing hooks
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

<!-- done: 9 findings, files read: 18 -->
