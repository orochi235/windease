## A window entirely past one border cannot be shrunk from its far edge
- where: src/layout/desktop/resize.ts:77 (edgeRange)
- scenario: With scrolling enabled and no clamp, place a 100px-wide window at x=-200 and scroll left until its east handle is reachable. The handle's current position is -100. Dragging it 20px left should shrink the window to 80px with its west side fixed. The minimum is forced to the current position because it is negative, so the window stays 100px wide. A west handle past the right edge has the symmetric problem.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: the viewport border bounds inward edge travel
- confidence: sure

## Desktop icon admission can run grid packing on every pointer move
- where: src/layout/desktop/strategy.ts:233 (desktopStrategy.canAccept)
- scenario: Wrap a grid configured with compact: 'up' and fixed columns, arrange explicit icon cells on the desktop, and hover a new icon over it. The desktop delegates the hover check to grid.canAccept, where explicit cells with compaction bypass the linear fast path. resolveTiling repacks the icons and sorts the explicit cells on every check. The desktop's admission path is required to stay O(items), with expensive checks deferred to drop time.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: design
- cause: full packing in forwarded hover admission
- confidence: sure

## A refused icon arrival can still displace desktop windows in a direct preview
- where: src/layout/desktop/layout.ts:100 (desktopGeometry)
- scenario: Use desktopStrategy(gridStrategy) with minimize: 'icon' and inner: { maxItems: 1 }. Supply one explicit icon and one implicit open window, then call layout with a minimized incoming window in preview.insertItem and insertIndex: 1. The grid rejects the extra icon and returns its incumbent geometry. Desktop converts the refused arrival into a shaded window anyway, consumes the first cascade slot, and shifts the incumbent open window even though isPreview is false.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: shade fallback includes an explicitly refused preview arrival
- confidence: sure

## A shaded fallback window is routed to the icon layer for keyboard navigation
- where: src/layout/desktop/strategy.ts:245 (desktopStrategy.navigate)
- scenario: Wrap a one-slot icon grid with a navigate hook that returns null at the end of the icon row, and use minimize: 'icon'. With the slot occupied, a second window minimizes to a focusable shade among the foreground windows. Arrow navigation from that shade calls the icon hook because its placement is minimized. The hook can veto the arrow even when there is an open window in that direction. Navigation from the shade should use desktop window geometry.
- evidence: read
- severity: low
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: navigation uses requested icon status instead of the displayed layer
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
