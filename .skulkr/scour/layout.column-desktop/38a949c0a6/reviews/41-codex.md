## A flat wrapper reports a required inner key missing when the nested config supplies it
- where: src/layout/config-check.ts:386 (checkKeys)
- scenario: Wrap a custom strategy with configSpec `{ tileWidth: requiredField('number > 0') }` in desktopStrategy and pass `{ inner: { tileWidth: 120 } }`. Desktop forwards the nested bag and the required width is present. The checker validates that bag successfully, then reports that the flat `tileWidth` is missing because the merged wrapper spec still declares it required.
- evidence: read
- severity: medium
- fix: src/layout/config-check.ts, src/layout/inner-config.ts
- size: function
- cause: flat required fields remain active under nested forwarding
- confidence: sure

## A required inner key disappears when an optional wrapper key shares its name
- where: src/layout/config-check.ts:375 (checkKeys)
- scenario: Wrap a custom strategy whose configSpec requires numeric `handleSize` in desktopStrategy and supply an empty config. The inner strategy receives the empty flat bag, so its required handleSize is missing. The merged schema sees only desktop's optional handleSize, and the separate inner check skips the absent value before checking whether it is required.
- evidence: read
- severity: low
- size: line
- cause: shared-field validation skips missing values
- confidence: sure

## Dragging a resize-locked zoomed window after a viewport resize changes its displayed size
- where: src/layout/desktop-controls.ts:367 (unzoomForDrag)
- scenario: Zoom a window in a 400×300 desktop, resize the viewport to 600×450, then enable the window's resize lock and drag its title band a few pixels. The window displays at 600×450 before the drag. The locked branch returns without supplying any geometry adjustment. The drag changes x or y, so zoomOf stops recognizing the record and the next layout renders the stored 400×300 size. The resize-locked drag should move the window while preserving its displayed extent.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts, src/layout/desktop/dispatch.ts, src/layout/desktop/place.ts
- size: design
- cause: responsive zoom recognition depends on unchanged position
- confidence: sure

## Invalid list entries still activate config conflicts
- where: src/layout/config-check.ts:248 (hasValidValue)
- scenario: A custom strategy declares `modes: listOf(['compact'])` and a conflict that marks `gap` ignored when `modes` is set. It activates compact mode only when its list validates. Checking `{ modes: ['expanded'], gap: 12 }` correctly reports the invalid list entry, but also claims gap is ignored. The list fails the declared spec and leaves the strategy's gap active.
- evidence: read
- severity: low
- size: line
- cause: list conflict validation checks only the array shape
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
