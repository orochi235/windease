## Insertion measurement reads the DOM from a core module
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: Measuring the insertion seam for a rendered container calls querySelectorAll, getAttribute, closest and getBoundingClientRect from insertionIndex.ts. The core module also supplies the pure midpoint calculation. The repository requires DOM reads to live in React or a DOM adapter so the insertion logic stays host-independent.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: DOM measurement co-located with core arithmetic
- confidence: sure

## Paint-stack hit testing reads the DOM outside a DOM adapter
- where: src/dnd/paint-stack.ts:12 (topmostAt)
- scenario: Dragging across overlapping targets at equal depth invokes browser root and paint-stack reads in paint-stack.ts, which is outside React and the DOM adapters permitted by the core boundary.
- evidence: read
- severity: medium
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts
- size: function
- cause: browser hit testing lives in a core path
- confidence: sure

## A controlled destination receives an order for a group that would dissolve
- where: src/dnd/controlledOrder.ts:128 (commitControlled)
- scenario: A destination group D has autoUnsplit and contains only an autoPrune group G with one pane P. Drop P into D with D controlled and its outer parent uncontrolled. The same uncontrolled move prunes G and promotes P out of D into the outer parent. The controlled drop instead tells D's owner to render [P] under D. The replacement identifies D itself, which never appears in the array being mapped, so the callback silently proposes a different destination.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: destination dissolution treated as a child replacement
- confidence: sure

## A float that starts floating during stack-drop admission keeps its old placement
- where: src/dnd/structuralDrop.ts:59 (dropStack)
- scenario: Drag a tiled child of floatingStrategy(stripStrategy) onto a pane to create a stack with tear: 'float'. A stackDrop transaction.begin listener marks the source floating, for example when finishing a concurrent float transition. Live admission sees the floating child and checks it as docking, but dropStack already captured an absent dock plan. With a headless DragEngine using getStrategy and no ContainerHost, no other float-wrap cleanup handles it, so the new tab retains placement.floating.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: dock plan selected before live admission
- confidence: sure

## Equal-depth targets in mixed shadow roots lose their paint order
- where: src/dnd/paint-stack.ts:26 (topmostAt)
- scenario: A document target and a target inside an open shadow root sit at the same composed depth and overlap. The shadow target is visibly above the document target. The candidates have different roots, so document.elementsFromPoint reports the shadow host, whose composed ancestors cannot lead to the registered target inside it. The underlying document target wins instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document hit stack is not resolved into shadow roots
- confidence: sure

## A tear ignores the target resolver's explicit rejection
- where: src/dnd/DragEngine/targets.ts:196 (candidateFor)
- scenario: The nearest floating ancestor of a tear-enabled stack registers getDropIntent returning { kind: 'reject' } over a reserved region of its bounds. Dropping a tab there still floats it if the remaining acceptance checks pass, because candidateFor returns the tear before consulting the resolver. The reject intent is the target's documented refusal of a point.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: tear detection bypasses point rejection
- confidence: sure

## Split docking can use the source parent's previous strategy
- where: src/dnd/structuralDrop.ts:137 (dropSplit)
- scenario: Split a desktop pane into a new tear-enabled stack specified by drop.wrap. The caller's makeStackId switches the desktop parent to a strip while allocating the tab wrapper ID. The second admission check sees a strip source and projects a plain transfer. dropSplit retains the desktop docking hook it read before the callback and clears the pane's carried x and y anyway.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: docking strategy captured before wrapper allocation and readmission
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

<!-- done: 7 findings, files read: 16 -->
