## A displaced floating destination receives the unadjusted tear cursor
- where: src/dnd/DragEngine/targets.ts:343 (candidateFor)
- scenario: Drag a tab from a tear-enabled stack toward its floating ancestor while that ancestor is sliding back from an insertion preview. If it is still drawn 80 screen pixels to the right of its base position at release, hit testing adds 80 pixels to find it in the drawn frame. The tear candidate passes the raw cursor to the target's current contentPoint, so the tab lands 80 layout pixels left of the intended position at unit scale.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: hit testing and tear geometry use different cursor coordinates
- confidence: sure

## A replacement bounds callback loses authority when a preview displaces the target
- where: src/dnd/DragEngine/targets.ts:270 (hitTargetAt)
- scenario: A headless host registers a nested target with bounds, frame and clips for its measured box, then adds a newer registration with bounds returning null while the destination is inactive. With no preview the merged bounds correctly excludes it. Once its parent maps the pointer to a displaced point, hit testing takes frame and clips from the older layer and offers the inactive target. The latest bounds registration should control which geometry can claim the hover in both cases.
- evidence: read
- severity: medium
- size: function
- cause: displaced hit testing combines geometry from incompatible registration layers
- confidence: sure

## Displaced targets disappear when they use the documented frame default
- where: src/dnd/DragEngine/targets.ts:184 (displacedFrame)
- scenario: A host supplies a nested target's bounds and viewport clips. Its bounds already equal its full frame, so it omits the optional frame callback. The target works until the parent maps a cursor to a displaced point during a preview. The displaced path returns null before trying bounds, so an ancestor can claim a drop that still belongs to the nested target.
- evidence: read
- severity: low
- size: line
- cause: missing bounds fallback in the displaced hit test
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
src/dnd/paneLayer.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 3 findings, files read: 19 -->
