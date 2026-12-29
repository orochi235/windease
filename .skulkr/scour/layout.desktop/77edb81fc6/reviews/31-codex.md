## Direct drop previews skip desktop processing for arrivals supplied as insertItem
- where: src/layout/desktop/layout.ts:54 (desktopGeometry)
- scenario: Call desktopStrategy().layout with the destination's current items and a preview carrying insertId 'mail', insertIndex 0, and insertItem for Mail with a 240 by 160 preferred size. Mail is absent from placements and the receiving cascade stays unchanged. LayoutPreview requires the arrival to be laid out at the prospective insertion point. The same omission affects minimized arrivals with a grid icon layer. Grid can draw the supplied icon through its preview, but desktop cannot emit its restore control because its icon inventory lacks Mail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Desktop classifies the existing row and only forwards the arrival as an inner preview hint
- confidence: sure

## A desktop accepts an ordinary grid pane that it cannot display
- where: src/layout/desktop/strategy.ts:208 (desktopStrategy)
- scenario: Drag a visible grid pane with no placement.size, content measurement, or preferredSize into a desktop with a grid icon layer. The non-icon fast path accepts it, and the ordinary insert commit moves the pane without adding size. placeWindows then returns it as unplaced, so the pane vanishes after an accepted drop. The desktop should refuse a window it cannot show or supply a usable size during the drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Window admission ignores the size required for placement
- confidence: sure

## A window's fill flag overrides its configured icon width
- where: src/layout/desktop/place.ts:75 (layers)
- scenario: Minimize a window carrying placement.fill true into desktopStrategy(stripStrategy), with a 400px viewport and iconWidth 64. The fill flag can have been set while the pane was in a strip and survives a move. The projected item retains it, so the horizontal icon strip consumes the available 400px for the lone icon instead of using the projected 64px extent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Icon projection strips size and share but retains fill
- confidence: sure

## A shaded fallback honors the proposed reorder but reports that it did not
- where: src/layout/desktop/layout.ts:111 (desktopGeometry)
- scenario: Use desktopStrategy(gridStrategy) with minimize 'icon' and inner maxItems 1. Put an explicit icon first so it takes the grid slot, then an open window and a minimized window that falls back to a shade. Call layout with a reorder preview and the shade spliced before the open window. The shade and window take their new cascade positions, but grid returns isPreview false because it could not place the minimized item. Desktop propagates false even though it drew the dragged item at its prospective position. A host using isPreview to decide whether to show the ghost treats that honored reorder as rejected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Window preview detection excludes all projected icons, including those placed as shades
- confidence: sure

## A nested icon desktop can zoom and rewrite the minimized window
- where: src/layout/desktop/layout.ts:142 (composeDesktop)
- scenario: Use desktopStrategy(desktopStrategy()) with minimize 'icon' and minimizable true. Give a window placement.controls ['minimize', 'zoom'], then minimize it. Its projected icon still has a scoped inner zoom button even though the icon layer's drag and resize handles are suppressed. Pressing it routes to the inner desktop, which writes viewport-sized placement.size, clears minimized, and moves the real window to (0, 0). The icon layer should leave the original window geometry to the outer desktop's controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The projected-icon affordance filter misses click controls that resize
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize-edge.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 5 findings, files read: 9 -->
