## A direct arrival preview omits ordinary desktop windows
- where: src/layout/desktop/layout.ts:71 (desktopGeometry)
- scenario: Call desktopStrategy().layout with an empty row and a preview whose insertItem is an incoming window with a 100×80 preferred size. The strategy returns no rect and never marks the preview honored. LayoutPreview supplies the incoming item for this supported call, and it should appear at its prospective desktop position. The code considers insertItem only for icon arrivals.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incoming preview items are only projected into the icon layer
- confidence: sure

## A projected icon can expose an inner desktop's Zoom control
- where: src/layout/desktop/layout.ts:148 (composeDesktop)
- scenario: Wrap a desktop with inner controls ['zoom'] in a desktop with minimize 'icon' and outer controls ['minimize']. A minimized window gets the outer Restore button and the inner Zoom button. Clicking the inner Zoom button dispatches against the same node, clears minimized, and overwrites the real window's x, y, and size using the inner desktop's zoom geometry. The minimized window should expose its outer restore action without an inner action that rewrites its window geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected icons suppress resize and drag handles but retain zoom controls
- confidence: sure

## The icon grid can veto a preview after the desktop has placed a fallback shade
- where: src/layout/desktop/layout.ts:115 (desktopGeometry)
- scenario: A direct caller uses desktopStrategy(gridStrategy) with minimize 'icon' and inner maxItems 1. It passes the prospective row [ordinary icon, minimized window] and a reorder preview for the minimized window in slot 1, as LayoutPreview requires. The grid reports isPreview false because the source has no cell, and the desktop places the source as a shade. The desktop preserves the grid's false flag even though it has placed the source at its prospective fallback position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback shades are excluded from the desktop preview success check
- confidence: sure

## A window's carried strip fill setting can expand its minimized icon
- where: src/layout/desktop/place.ts:75 (layers)
- scenario: Move a pane with the documented placement.fill: true setting from a strip into desktopStrategy(stripStrategy). The store carries its placement into the desktop. Minimize it to a 64px icon in a 500px horizontal icon strip. The projected icon retains fill, so the inner strip gives it the available width instead of using its 64px content measurement. The desktop already strips size, span, and share so the old sizing settings yield to the icon size. Fill must yield too.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: icon projection retains a sizing override that outranks its measurement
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

<!-- done: 4 findings, files read: 9 -->
