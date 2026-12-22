## Floating panels ignore fixed placement sizes
- where: src/layout/floating.ts:140 (sizeOf)
- scenario: Float a tab that already has a fixed placement size of 240×160, with no measurement or preferred size, and omit the optional tear size. The concepts guide says a usable fixed size is sufficient, but floating computes 0×0 and withholds the tab. The same size resolver also rejects it in drag admission.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed placement size omitted from size resolution
- confidence: sure

## Floating drag handles can paint below forwarded tiled handles
- where: src/layout/floating.ts:502 (compose)
- scenario: Wrap a strategy that emits a tiled handle with rect.z of 0 and paintDepth of 10. A floating pane and its handle get z of 2, while the tiled handle retains paintDepth 10. In the overlapping region the tiled handle paints and takes pointer input above the floating pane. React uses paintDepth as the explicit handle z-index, and desktop's equivalent layer calculation accounts for it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layer baseline ignores explicit affordance paint depth
- confidence: sure

## An incoming floating preview can be laid out as a tile
- where: src/layout/floating.ts:466 (compose)
- scenario: Call floatingStrategy(gridStrategy).layout with a tiled resident and a cell preview whose insertItem is marked floating and is absent from items. The wrapper checks only residents to decide whether the preview belongs to it. It forwards the floating insertItem to the grid, which projects it into the target cell and reflows the tiled layer. Incoming floating preview items should stay out of the grid just as resident floating items do.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview routing ignores incoming item geometry and placement
- confidence: sure

## Mirrored grid span drags start from the reflected span value
- where: src/layout/frame-fields.ts:324 (payloadHandlers.press)
- scenario: Put a divided-row grid in a desktop's bottom-origin icon layer. With a resizable icon spanning one row in a 1–3 range and ending at the grid's last row, the mirrored handle reports valueNow 3 and a pointer step. React captures 3 as press.snap.value. Forwarding reflects both pointer coordinates back but leaves the 3 intact, so the grid's first small pointer movement can request a three-row span when the actual press started at one row.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: mirrored event maps press position without mapping its bounds value
- confidence: sure

## The tiled navigation hook can block arrow navigation from a floating panel
- where: src/layout/floating.ts:589 (floatingStrategy)
- scenario: Wrap a custom tiled strategy whose navigate hook returns null when its current pane has no neighbor. Press an arrow key on a floating panel with a visible geometric neighbor. The wrapper passes the floating panel's ID as from while filtering it out of items. The tiled hook sees no matching pane and returns null, so focus resolution stops instead of using geometric navigation from the floating layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forwarded navigation filters the row without checking ownership of its origin
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 5 findings, files read: 5 -->
