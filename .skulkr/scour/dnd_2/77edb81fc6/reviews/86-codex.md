## An independently positioned target's nested clip uses the wrong pointer coordinates
- where: src/dnd/DragEngine/targets.ts:218 (displacedFrame)
- scenario: Portal a registered container out of its logical parent's layout so its registration reports an independent carrier. Its child target reports its own carrier and is moved by an insert preview inside the portal. An overflow clip inside the portal is carried by the portaled container. The child hit point correctly starts from the portal's independent geometry, but the clip uses pointIn(portaledContainer), which applies displacement from the logical parent's preview to the clip test. A cursor inside the clipped child can lose its hover when the logical slot is displaced or withheld.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip mapping discards the enclosing target's geometry carrier
- confidence: likely

## Auto-scroll uses a portaled target's logical slot for an attached scroller
- where: src/dnd/DragEngine/targets.ts:240 (scrollPoint)
- scenario: A headless host registers a target portaled out of a strip with geometryCarrier returning null and a scroll box attached to that target. It omits scroll.within, which defaults to the target. The strip preview maps points in the logical slot 80 pixels down. A pointer 5 pixels from the top of the portal's scroller hits the portal correctly, but auto-scroll tests the pointer 85 pixels down the box and fails to scroll up.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default scroller mapping bypasses the target's geometry carrier
- confidence: sure

## Overlapping inline panes are treated as a vertical list
- where: src/dnd/insertionIndex.ts:116 (axisFromRects)
- scenario: A horizontal CSS flow container has two 100px-wide inline-block panes on one line with the second overlapping the first by 10px using a negative margin. flowAxis asks axisFromRects with inline x and blockFlow true. The pair has the same line but fails the non-overlap test, so axisFromRects returns y. Drop seams follow the panes' top and bottom halves instead of their left and right halves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inline detection requires disjoint main-axis bounds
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
