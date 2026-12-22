## Forwarded point adapters leave the press origin in the outer frame
- where: src/layout/forward.ts:196 (forwardInner)
- scenario: A wrapper supplies a translated point adapter and forwards a grid seam drag with a press origin. The live point moves into the inner frame but payload.press.point stays in the outer frame. Grid resize subtracts the original press point from the live point, incorporating the wrapper's translation into the resize delta.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: omitted absolute press coordinate
- confidence: sure

## A floating pane anchored to scrolling content is clamped to the viewport
- where: src/layout/floating.ts:687 (floatingStrategy.reduce)
- scenario: Wrap a scrolling grid with snapToPanes and drag a floating panel toward the corner of a tiled pane past the first viewport. The candidate position and each pane corner are clamped to the initial viewport, so distinct offscreen corners collapse onto the same position and the float cannot follow the pointer into the scrolled area. Corner placement must use the scrollable content bounds for pane targets.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: viewport clamping applied to content coordinates
- confidence: sure

## Mirrored grid span drags start from the reflected span count
- where: src/layout/frame-fields.ts:324 (payloadHandlers.press)
- scenario: Put grid icons in a desktop with iconFrom set to a bottom corner. Use a divided-row grid whose bottom cell can resize from one row to three. The reflected handle advertises valueNow 3 for a one-row span, and the pointer adapter records 3 in press.snap.value. The frame adapter mirrors both pointer positions but keeps the 3. A slight drag therefore asks the grid to start resizing from three rows instead of one.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: reflected bounds and unreflected press baseline
- confidence: sure

## Floating drops the hover pointer when asking which tiled children can receive focus
- where: src/layout/floating.ts:573 (floatingStrategy.shownChildren)
- scenario: Wrap a pointer-sensitive tiler whose layout and shownChildren show A to the left of the pointer threshold and B to the right. With the pointer on the right, floating lays out B but calls the tiler's shownChildren without the pointer, so the tiler reports its default A. The focus projection intersects that answer with the actual placements and excludes B from keyboard navigation.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: omitted hover pointer
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 4 findings, files read: 5 -->
