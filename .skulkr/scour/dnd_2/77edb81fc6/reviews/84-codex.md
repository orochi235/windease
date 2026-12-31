## A displaced target inside a portal is clipped in its old coordinate space
- where: src/dnd/DragEngine/targets.ts:223 (displacedFrame)
- scenario: A pane's container is drawn in a fixed portal while its logical parent is showing an insertion preview that shifts its children 100px. Inside the portal, a nested preview shifts a scrollable child 30px. The child's hit point follows the portal and gets only the 30px shift, but the clip attached to that child is tested via its logical ancestry and gets both shifts. A pointer inside the child's scroll viewport can miss the child. The clip should follow the rendered pane carrying its box.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: clip mapping discards the geometry carrier
- confidence: sure

## Auto-scroll follows the displaced logical slot of a portaled scroller
- where: src/dnd/DragEngine/targets.ts:241 (scrollPoint)
- scenario: A container is rendered in a viewport-independent portal with its own scroll box. Its logical parent previews an insertion that shifts its pane slot 100px. The target still hits at the portal's location. When the scroller identifies the portaled pane as its owner, the scroll calculation applies the 100px displacement anyway. A pointer in the middle can trigger scrolling, or one near the top can fail to scroll upward. The edge ramp should follow the scrolling box's actual carrier.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragController.ts
- size: function
- cause: scroll mapping ignores portal geometry
- confidence: likely

## A portal target can inherit child displacement from a different rendering
- where: src/dnd/DragEngine/targets.ts:107 (mergeAvailableLayers)
- scenario: A mounted container supplies child-point mapping while its local insertion preview pushes a child down. A second registration for the same container supplies portal bounds but no child-point mapper. A nested target rendered in that portal follows the effective portal parent, but through() still applies the mapper from the earlier rendering. The nested target misses a pointer over its actual box or claims a point outside it. The child-point mapping needs to come from the view that draws those children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: view-dependent child mapping survives a geometry-layer change
- confidence: sure

## An overlapping row of inline panes resolves drops along the block axis
- where: src/dnd/insertionIndex.ts:114 (axisFromRects)
- scenario: A CSS-flow container holds a row of 100px inline-block cards with a negative horizontal margin so their starts are 80px apart. Each adjacent pair overlaps on both axes, so the inline test fails, and the block-flow fallback chooses y. The drop intent then reads the cards' vertical halves for insertion, so moving across the horizontal row cannot select the intended seams. An inline row should still use x when its cards overlap.
- evidence: read
- severity: low
- fix: src/react/dnd/flowSeams.ts
- size: function
- cause: inline axis detection requires disjoint inline bounds
- confidence: sure

## A frozen grid gutter disappears at ordinary zoom levels
- where: src/dnd/paneLayer.ts:74 (stickyGutterAt)
- scenario: Two headings in a frozen row start at layout x=60 and x=170, are 100px wide and have a 10px gap. At 110% zoom, the screen projection gives the second heading start 187.00000000000003 and first heading end plus scaled gap 187. With the pointer in the middle of that gutter and no pane below it, the strict comparison rejects the frozen row and insertion follows the scrolling layer. The full gutter should still belong to the frozen row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: exact comparison of separately projected screen edges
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

<!-- done: 5 findings, files read: 19 -->
