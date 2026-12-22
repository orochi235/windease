## A mirrored grid span handle starts its pointer drag from the wrong span
- where: src/layout/frame-fields.ts:324 (payloadHandlers.press)
- scenario: Put a resizable one-column grid inside desktop with iconFrom: 'bottom-left', two icons in two divided rows, and no row cap. Press the last icon's mirrored row-span handle while it spans one row. With a legal range of 1–2 the outer handle captures value 2 in press.snap.value. A small pointer movement forwards that 2 as the initial inner span, so the grid grows the icon to two rows before the pointer has traveled half a cell. The forwarded baseline should be one while the pointer travel reverses.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: reflected bounds value is captured by the host but only the press point is mapped inward
- confidence: sure

## Corner snapping misses the visible corners of sticky panes after scrolling
- where: src/layout/floating.ts:674 (floatingStrategy.reduce)
- scenario: Wrap a scrolling grid that has a sticky pane below the first row, enable snapToPanes and scroll until the sticky pane moves from its nominal layout position. Drag an overlay to the displayed corner of the sticky pane, away from any other snap target. Corner snapping tests the pane's unscrolled rect and can leave the overlay free. It should snap to the visible corner and keep following the sticky pane.
- evidence: read
- severity: medium
- size: function
- cause: corner targeting uses nominal pane geometry even though the event carries the layout viewport
- confidence: likely

## A tab with a fixed placement size can disappear when floated without a size override
- where: src/layout/floating.ts:140 (sizeOf)
- scenario: Give a stack tab placement.size of {w: 240, h: 160}, with no natural or preferred size. Call floatNode into a floating-strategy parent with an at point and omit size as the tearing documentation permits for an already sized tab. The floating layout ignores the retained fixed dimensions, computes 0×0 and withholds the tab. The existing fixed dimensions should make it placeable.
- evidence: read
- severity: medium
- size: function
- cause: floating size resolution omits fixed placement dimensions
- confidence: likely

## A replacement tile inherits an overlay's old snap target when it reuses an ID
- where: src/layout/floating.ts:611 (floatingStrategy.depart)
- scenario: Snap an overlay to a tiled pane with snap: 'fill', unregister that pane, and later register a different pane with the same ID. While the target is absent the overlay uses its free rect. When the replacement appears the overlay jumps to fill it without any movement from the user. Structural departure should release references to the departed pane so the overlay keeps its free rect.
- evidence: read
- severity: medium
- size: function
- cause: departure removes the departing child's own entry but leaves other children's target references
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 4 findings, files read: 5 -->
