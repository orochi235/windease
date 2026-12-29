## A carried fill flag overrides the minimized icon width
- where: src/layout/desktop/place.ts:75 (layers)
- scenario: Move a strip pane with the documented `placement.fill: true` into a desktop with a horizontal strip icon layer. Minimize it beside a regular icon. The projected item retains `fill`, so the strip assigns it the remaining row width instead of the configured icon width, even though desktop strips the window's other size overrides.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: line
- cause: incomplete stripping of placement sizing overrides
- confidence: sure

## A direct window-arrival preview omits the incoming window
- where: src/layout/desktop/layout.ts:71 (desktopGeometry)
- scenario: Call desktop layout with an existing window in `items` and a second window with a preferred size supplied via `preview.insertItem`, targeting the first slot. The preview only projects arrivals into the icon layer, so it omits the incoming window and leaves the first window at cascade slot zero. The LayoutPreview contract calls for layout at the prospective insertion index.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: incoming preview items are handled only in the icon layer
- confidence: sure

## Switching icon pages draws the previous page's minimized windows as shades
- where: src/layout/desktop/layout.ts:98 (desktopGeometry)
- scenario: Wrap a paged icon strategy in a desktop with `minimize: 'icon'`. Put two sized minimized windows on different pages. The pager assigns each an icon slot and withholds the off-page one. Desktop treats the missing current-page rectangle as a capacity rejection, draws that window as a shade in the main desktop, and switches which shade is visible when the page changes. The pager's assigned but inactive icons should stay withheld.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: design
- cause: missing placement conflates capacity rejection with intentional withholding
- confidence: sure

## A direct iconification preview omits the Restore control
- where: src/layout/desktop/layout.ts:95 (desktopGeometry)
- scenario: With a grid icon layer, `minimize: 'icon'`, and `minimizable: true`, preview an incoming minimized window supplied only as `preview.insertItem` over a free grid cell. The grid returns its icon rectangle, but the desktop's projected-icon set and Restore-control loop are built only from items already in the row. The preview icon lacks the Restore control that appears over the same cell after insertion.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: projected arrival is forwarded to layout only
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
