## Preview displacement lets an unrelated target mask the paint-stack winner
- where: src/dnd/DragEngine/targets.ts:239 (hitTargetAt)
- scenario: During a live preview, two equal-depth targets map the cursor to different screen points. At the second target's mapped point, an overlapping registration paints above it but belongs to a different mapped point. topmost receives both IDs, returns the unrelated registration, and the subsequent point check discards that answer. If the first point yields no winner, registration order takes over even when the second target is topmost among the candidates at its mapped point.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: paint candidates are filtered by mapped point after hit testing
- confidence: sure

## A controlled reorder can publish a different seam from the drop it commits
- where: src/dnd/DragEngine/landing.ts:35 (landingPreviewFor)
- scenario: Use the store-writing reverse-order callback from src/dnd/DragController.controlled-order.test.ts. Drag c to seam 0 in the unpinned order [a,b,c]. The trial and release produce [b,a,c], but hover still advertises seam 0 with no changed sibling order. A host using DragState for an insertion marker shows the opposite end from the actual landing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the same-parent shortcut assumes the absence of arrival hooks rules out a changed landing
- confidence: sure

## A preview can make a clipped child claim the pointer outside its ancestor
- where: src/dnd/DragEngine/targets.ts:176 (under)
- scenario: A scroll viewport spans screen y=0–100. An inner target belongs at y=100–150 and a live preview shifts it up to y=50–100. A cursor at y=125 maps to y=75 in the displaced target. The target wins the hover even though at rest that part is clipped by the viewport. The ancestor clip needs to be evaluated at the ancestor's point even when the child contains its mapped point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mapped child containment bypasses the ancestor clip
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
