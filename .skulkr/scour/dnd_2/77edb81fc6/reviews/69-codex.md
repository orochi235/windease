## A target with bounds and clips disappears during displacement when it omits frame
- where: src/dnd/DragEngine/targets.ts:184 (displacedFrame)
- scenario: Register a target with bounds and clips and leave frame unset, as DropTarget allows. When an enclosing preview shifts the target, hitTargetAt takes the displaced path. That path reads only frame and skips the target even when the mapped point is inside its bounds and every clip. The frame is documented to default to bounds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing frame fallback on displaced hit testing
- confidence: sure

## A tear into a moved floating container uses the pointer in the wrong coordinate space
- where: src/dnd/DragEngine/targets.ts:343 (candidateFor)
- scenario: A nested desktop belongs at y=0 and a preview draws it at y=100. A tear at y=110 still hits the desktop's resting area, and hit testing sends y=210 to its resolver. The tear candidate sends y=110 to tearInputAt, which subtracts the drawn origin and places the pane at local y=10. The equivalent resting offset is y=110.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw cursor used after hit testing remaps it
- confidence: sure

## Auto-scroll can ignore a moved pane that contains the scroller
- where: src/dnd/DragEngine/targets.ts:204 (scrollPoint)
- scenario: A headless host keeps a nested target fixed while a preview moves its scroller's owning pane down 80px. The host's childPoints returns the original point for the fixed target and scroll.within identifies the moved pane. With the pointer 5px below the scroller's resting bottom, scrollPoint takes the identity shortcut and compares that point to the displaced box. It can stop scrolling where it should continue toward the bottom.
- evidence: read
- severity: low
- fix:
- size: function
- cause: point identity shortcut ignores scroll owner
- confidence: likely

## Hit testing follows the truth parent of a target still drawn in its previous parent
- where: src/dnd/DragEngine/targets.ts:164 (drawnPoints)
- scenario: In a throttled store, move a nested drop target from A to B while its rendered record is held by a transit dwell. A still draws that target, and a drop preview in A displaces it. drawnPoints consults B's childPoints because membership in truth has already moved. The target can then claim the pointer over its preview position, or miss the pointer over its resting position, until publication catches up. Its coordinate mapping needs the ancestry that produced the measured geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live membership used to map published geometry
- confidence: likely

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

<!-- done: 4 findings, files read: 19 -->
