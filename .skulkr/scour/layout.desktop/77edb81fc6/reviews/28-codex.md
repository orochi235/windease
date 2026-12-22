## Resizing a zoomed window can snap the untouched dimension back to its old viewport size
- where: src/layout/desktop/dispatch.ts:219 (resizeWindow)
- scenario: Zoom a window in an 800×600 desktop, then grow the desktop to 1000×700. Layout displays the window at 1000×700 while placement.size still says 800×600. Shrink it using only its east edge. Dispatch clears zoomRecord and writes the new width but retains the stored height of 600, so the bottom edge jumps 100 pixels.
- evidence: read
- severity: medium
- size: function
- cause: resize starts from the stored zoom size when clearing the zoom record
- confidence: sure

## Moving a resize-locked zoomed window changes its size after a viewport resize
- where: src/layout/desktop/dispatch.ts:337 (dispatchDesktop)
- scenario: Zoom a window at 800×600, resize the desktop to 1000×700, then lock the window's resize axis and drag its title with clamping off. The title drag updates x and y only, invalidating the zoom record's coordinate match. The next layout switches from the current 1000×700 zoom rect to the old 800×600 placement.size, although the documented lock.resize behavior is to move the window without resizing it.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts
- size: function
- cause: moving a dynamically sized zoom rect invalidates zoom without preserving the displayed extent
- confidence: sure

## A desktop wrapped as an icon layer shades projected icons again
- where: src/layout/desktop/place.ts:70 (layers)
- scenario: Use desktopStrategy(desktopStrategy()) with outer minimize 'icon', iconWidth 40, iconHeight 64, and an empty inner config. Minimize an ordinary window. Its projection carries the original minimized flag into the inner desktop, whose placeWindows applies its default 28-pixel shade height. The icon is rendered 40×28 even though the outer desktop supplied a 40×64 icon.
- evidence: read
- severity: low
- size: design
- cause: icon projection forwards window geometry state to the icon strategy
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
