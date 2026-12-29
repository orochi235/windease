## Iconifying a former strip fill pane makes it consume the icon strip's spare space
- where: src/layout/desktop/place.ts:76 (layers)
- scenario: Move a pane with the documented placement.fill flag from a strip to a desktop using a strip as its icon layer. Minimize it with minimize: 'icon'. The projected icon retains fill, so the inner strip allocates its spare extent to the icon instead of sizing it from iconWidth or iconHeight like other minimized windows.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: projected icons retain the fill size override
- confidence: sure

## A directly supplied incoming window is omitted from the desktop preview
- where: src/layout/desktop/layout.ts:71 (desktopGeometry)
- scenario: Call the public layout hook with an empty desktop and a preview whose insertItem is a normal window with a 100 by 80 preferred size. The desktop lays out an empty window list and does not mark the result as a preview. The same arrival works when the caller splices it into items first, although insertItem is also part of the public preview input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direct arrivals are handled only for the icon layer
- confidence: sure

## The documented headless resize grip drifts when its handle changes thickness
- where: src/layout/desktop/dispatch.ts:202 (resizeWindow)
- scenario: Use the README's point and grabOffset protocol to drag the east edge of a 24 px wide window with title dragging and the default edge size. Starting at the handle center x=21, move to x=13, then to x=12. The first dispatch correctly leaves width 16, but that narrows the handle from 6 to 4 px and leaves its center at x=14. The second dispatch shrinks by 2 px instead of 1 px, losing the original edge grip. The React path supplies a separate edge offset.
- evidence: read
- severity: low
- fix: README.md
- size: function
- cause: center-based resize fallback uses geometry that changes relative to the edge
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

<!-- done: 3 findings, files read: 9 -->
