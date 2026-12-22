## A tiled affordance can paint over a floating panel
- where: src/layout/floating.ts:502 (compose)
- scenario: An inner strategy returns a seam with rect.z of 0 and paintDepth of 10. With one floating child the wrapper assigns the child z of 2, so the seam is painted and hit-tested above the floating panel even though the floating layer is supposed to cover the tiled layer and its handles.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layer calculation ignores the affordance's explicit paint depth
- confidence: sure

## A disappearing corner target restores the snapped origin instead of the free position
- where: src/layout/floating.ts:196 (resolveOrigin)
- scenario: Drag a floating panel to x=117, y=22 and let it catch a tiled pane's corner at x=112, y=22. The reducer stores the former in x/y and the latter in anchoredAt. Hide the tiled pane and the panel remains at x=112 instead of returning to x=117 as documented for snapToPanes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: target-loss fallback uses the cached displayed anchor
- confidence: sure

## Keyboard fill snapping targets a sticky pane's unscrolled geometry
- where: src/layout/floating.ts:299 (dragFill)
- scenario: With a sticky grid header logically at y=0–50 and the grid scrolled to y=100, the header is drawn at y=100–150. Place a free floating panel so a keyboard nudge moves its center to y=125 over the displayed header. The keyboard branch hit-tests the ordinary row drawn behind it, while a pointer drag there correctly selects the header.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sticky pane projection runs only for pointer gestures
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 3 findings, files read: 5 -->
