## The hover keeps the requested seam after a throttled sibling reorder moves the landing
- where: src/dnd/DragEngine/landing.ts:45 (landingPreviewFor)
- scenario: With publication held, the destination still draws A, B, C while its truth order is B, A, C. A cross-parent drag asks for seam 0, before drawn A. The commit correctly anchors before A and leaves B, X, A, C. Because X landed at the translated truth index and the trial did not reorder the incumbents, the hover still advertises seam 0 even though one visible sibling precedes X in the accepted order.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/landing.ts
- size: function
- cause: truth index equality substitutes for visible seam equality
- confidence: sure

## A drop redirected by a land hook advertises an insertion seam in a container the pane just left
- where: src/dnd/DragEngine/landing.ts:44 (landingPreviewFor)
- scenario: Drop X into a staging container whose strategy land hook calls moveNode to route arrivals into a separate container. With no restrictive admission policy the trial accepts and the staging container still exists, but its child order does not contain X. The hover nevertheless reports an insertion seam after every visible staging child, since renderedSeam never encounters X. The accepted outcome has no landing seam in staging.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/landing.ts
- size: function
- cause: missing dragged child treated as an append
- confidence: sure

## A controlled drop loses the actual destination when a land hook redirects the pane
- where: src/dnd/controlledOrder.ts:87 (commitControlled)
- scenario: A controlled source sends X to an uncontrolled staging container whose land hook moves arrivals to a third container. The accepted trial puts X in the third container. The source callback receives an order without X and a toOrder for staging that also lacks X, with toParentId still set to staging. A host applying the supplied orders cannot reproduce the accepted move and can drop X from its rendered tree.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: callback endpoints come from the initial plan despite reading settled orders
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
