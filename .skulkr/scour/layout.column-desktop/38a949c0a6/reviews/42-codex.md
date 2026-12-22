## Pane-relative channel rectangles reach the mapper without their enclosing pane
- where: src/layout/channel-rects.ts:44 (mapChannelRects)
- scenario: A strategy emits a badge rectangle under four numeric channel keys on a placed item and declares enclosing: { pane: true }. With tilt, the mapper receives no enclosing rect and Warp projects the badge at its own far edge, using a different scale from the pane's. The pane-relative declaration should keep the badge's offset and size proportional to the projected pane.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: enclosing lookup handles only string references
- confidence: sure

## Dragging a resize-locked zoomed window can change its size after a viewport resize
- where: src/layout/desktop-controls.ts:367 (unzoomForDrag)
- scenario: Zoom a window at 800×600, then set lock.resize and shrink the desktop to 640×480. Desktop renders the still-zoomed window at 640×480 while its placement size stays 800×600. Drag its title band. The lock branch returns null and dispatch patches the position. That invalidates zoomOf's exact match, so layout switches to the stored 800×600 size even though the window is resize-locked.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop/place.ts
- size: design
- cause: moving breaks the geometry match used for responsive zoom
- confidence: sure

## Nested inner configuration triggers a missing-field warning for an unused flat key
- where: src/layout/config-check.ts:392 (checkKeys)
- scenario: Wrap a custom icon strategy whose configSpec declares columns: requiredField('number >= 1') in desktopStrategy, then supply { inner: { columns: 3 } }. The nested check succeeds, but the required-field loop also reports missing config 'columns' from the merged flat schema. Desktop forwards only inner here, so the supplied configuration satisfies the requirement.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: function
- cause: required flat inner fields stay active when the nested bag wins
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
