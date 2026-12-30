## A controlled source receives its pretrial order after a store-backed destination rearranges it
- where: src/dnd/controlledOrder.ts:176 (prepareControlled)
- scenario: Extend the mixed-owner transfer in src/dnd/DragController.controlled-order.test.ts so the store-backed destination moves b out of [a,b,c] and then calls setChildOrder on that source with [c,a]. The accepted trial and store commit leave [c,a], but the host-owned source receives [a,c] and can render that stale order back into the store. The source callback should receive [c,a], just as its change already reports the destination's actual committed order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only destination metadata is refreshed after the store-backed write
- confidence: sure

## Preview displacement moves the hit test for an independently positioned portal target
- where: src/dnd/DragEngine/targets.ts:169 (drawnPoints)
- scenario: Register a container both in its normal tree position and through a later portal registration, as supported by the live drop-target registrations. While a parent preview changes the normal pane's slot, the parent childPoints mapper also moves the sample passed to the portal's mayContain and bounds callbacks. For example, a 100 px preview displacement makes a sample at x=510 in a fixed portal spanning x=500–550 test at x=610. The fixed portal loses the hover even though its own element stayed under the pointer.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: logical ancestry stands in for the active registration's geometry ancestry
- confidence: likely

## Offset block children are mistaken for a horizontal flow
- where: src/dnd/insertionIndex.ts:133 (axisFromRects)
- scenario: Use a flow Zone with ordinary block children A and B and a large left margin on B, such as A at (0,0) and B at (200,40), each 100 by 40. Neither pair of axis intervals overlaps and the fallback picks x. The React flow resolver therefore treats each horizontal half of B as a different seam, even though the block sequence runs top to bottom and its seam should be determined by the pointer's position on y.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: diagonal distance substitutes for the CSS block direction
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
