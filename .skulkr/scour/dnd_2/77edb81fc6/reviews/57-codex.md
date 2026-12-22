## A headless admission override can turn a desktop tear into an ordinary move
- where: src/dnd/DragEngine/tree.ts:100 (tearStrategyFor)
- scenario: Use an unhosted built-in desktop as the ancestor of a stack with tear: 'float' and register the desktop as a drop target. Supply a getStrategy('desktop') result that only answers canAccept, using the admission-only lookup supported by the engine. Drag a tab onto exposed desktop space. The lookup's strategy lacks float, so the ancestor search loses the desktop's built-in float hook and the candidate becomes an ordinary move. The tab should tear out at the cursor with the stack body's size. The same lookup at sourceFloatStrategy can turn a dock back into a plain move and leave the float placement and size record on the tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: float hooks resolved through the admission strategy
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
<!-- done: 1 findings, files read: 18 -->
