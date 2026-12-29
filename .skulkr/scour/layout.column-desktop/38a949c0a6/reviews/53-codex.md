## A horizontal shade drag loses the saved vertical position
- where: src/layout/desktop-controls.ts:44 (restoreShadePosition)
- scenario: In a 300 px tall desktop with `clamp: 'all'` and `drag: 'x'`, give a 100 px tall window a stored y of 270 and minimize it. The desktop holds the shade at the displayed y of 200 and saves the original y. Drag the shade horizontally, restore it, then enlarge the desktop to 500 px tall. The x change invalidates the entire shade record, so the window stays at y=200 instead of returning to its saved y=270 once there is room.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: shade position ownership checked for both axes together
- confidence: sure

## A temporary shade hold can turn Restore Size into Zoom
- where: src/layout/desktop-controls.ts:192 (zoomOf)
- scenario: On a desktop with `clamp: 'all'`, zoom a window capped at 100 px tall. Lock resize, drag the zoomed window to y=200 in a 300 px tall viewport, then unlock resize. Shrink the viewport to 250 px tall and minimize the window to a shade. The desktop holds the shade at the displayed y=150 and saves y=200 in shadePosition. That temporary hold makes zoomOf reject the still-active zoomRecord. The shade now offers Zoom instead of Restore Size, and clicking it replaces the pre-zoom size in the record with the zoomed size. A later Restore Size cannot recover the original size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary shade coordinates treated as a user move
- confidence: sure

## Optional schema keys can pick up Object.prototype values
- where: src/layout/config-check.ts:429 (checkKeys)
- scenario: A custom strategy declares an optional `toString: 'string'` config key and uses an empty object for defaults. checkKeys iterates declared keys and obtains the inherited Object.prototype.toString function from that empty object, so it reports a wrong-type config value for a key the host never supplied. The conflict reader can likewise treat inherited base-object values as config when their shapes match the schema.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited base-object defaults read as configured values
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
