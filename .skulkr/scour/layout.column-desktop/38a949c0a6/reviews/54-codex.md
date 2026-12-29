## Dragging out of zoom uses a stale width for a height-only content-sized window
- where: src/layout/desktop-controls.ts:448 (unzoomForDrag)
- scenario: In a desktop with zoom and title dragging enabled, give a child `sizing: { h: 'content' }` and no fixed placement size. Supply a measurement of 200×80 with `ContainerHost.setNaturalSize`, zoom the window, then update the measurement to 300×80 while zoomed. Drag from the middle of the title band with room to move. The unzoom patch clears the fixed size, so the window restores at the current 300 px width, but the grip calculation uses the saved 200 px width. The pointer lands 100 px from the left edge instead of 150 px. The drag clamp also uses the stale width.
- evidence: read
- severity: medium
- size: function
- cause: a measurement on one axis snapshots both axes
- confidence: sure

## An omitted constructor option produces a diagnostic for a function the caller did not supply
- where: src/layout/config-check.ts:429 (checkKeys)
- scenario: A custom strategy declares an optional `constructor: 'string'` option to select a pane factory by name. Its default config is an ordinary empty object. The check visits the declared key and reads Object.prototype.constructor, so it warns that the caller supplied a function even though the option was omitted. If the field is declared with `requiredField('string')`, the same read hides the missing-field diagnostic.
- evidence: read
- severity: low
- size: function
- cause: reads reach Object.prototype
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 2 findings, files read: 6 -->
