## A drag under resize lock can change a zoomed window's displayed size
- where: src/layout/desktop-controls.ts:367 (unzoomForDrag)
- scenario: Zoom a window at 400 × 300, enlarge its desktop viewport to 600 × 450, and enable the window's resize lock. Layout now shows it at 600 × 450. Drag its title band 8 pixels. The position write makes the old zoom record inactive, while this branch leaves the stored size at 400 × 300, so the window shrinks during a move that should preserve its displayed dimensions.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop/place.ts
- size: function
- cause: zoomed display size diverges from stored size
- confidence: sure

## A nested config still triggers missing-required diagnostics for the unused flat scope
- where: src/layout/config-check.ts:390 (checkKeys)
- scenario: Wrap a custom strategy declaring configSpec { scale: requiredField('number > 0') } with desktopStrategy and supply { inner: { scale: 2 } }. The nested scale validates and is what layout receives, but the merged outer spec still contains the flat scale declaration, so the checker also reports a missing required scale at the root.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: function
- cause: required-field check ignores whether flat forwarding is active
- confidence: sure

## Controls cover the north resize strip even when there is free space just below it
- where: src/layout/desktop-controls.ts:244 (controlAffordances)
- scenario: Give a non-draggable 100 × 40 window a 20px title band, a 20px north-only resize edge, and one Close control. The resize edge covers y=0–20. The normal title-band search finds no room, then the first fallback immediately puts Close at x=80–100 and y=0–20. That rectangle overlaps the live resize edge, even though the body fallback could put the same-size control at y=20–40. The two interactions should have separate hit regions here.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlapping fallback runs before the clear body search
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
