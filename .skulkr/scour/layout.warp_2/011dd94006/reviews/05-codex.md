## Adding an enclosing channel reference can change an independent frame's geometry
- where: src/layout/warp/map-result.ts:231 (mapResult)
- scenario: A custom strategy publishes an independent overlay frame under the ID of a placed pane, with no `enclosing` on the frame. Under tilt, the frame initially projects at its own depth. Add a badge channel whose `enclosing` names the overlay frame, and the frame itself switches to the pane's depth and moves, even though its own declaration is unchanged. The badge should inherit the overlay's existing coordinate frame. Attaching the overlay to the pane requires the explicit `{ pane: true }` declaration.
- evidence: read
- severity: low
- size: function
- cause: references to a channel treated as pane attachment
- confidence: sure

## Warp resize inversion uses the encoded edge after a desktop mirror flips it
- where: src/layout/warp/pass.ts:101 (desktopResizeEdge)
- scenario: Wrap a desktop with a resizable desktop as its icon layer, set the outer desktop's `iconFrom` to `'bottom-left'`, and add tilt outside the outer desktop. The inner window's north handle is drawn on its south edge, with `hitEdge: 's'`. Dragging it changes the drawn pane's near edge and therefore its perspective scale. Warp reads the north dispatch ID and uses a fixed-frame inverse, so the resize handle drifts from the cursor. The inverse should use the displayed edge, while dispatch should keep the original ID. A horizontally mirrored corner under swell similarly solves for the wrong edge.
- evidence: read
- severity: medium
- fix: src/layout/warp/invert.ts, src/layout/warp/compose.ts
- size: function
- cause: displayed resize edge ignored
- confidence: sure

## A padded title drag shifts a swelling window sideways during a vertical move
- where: src/layout/warp/swell.ts:223 (swell)
- scenario: Enable two-axis desktop title dragging with horizontal swell and start a drag two pixels left of an interior window's title band, within the default four-pixel hit padding. Move straight down with the same pointer x. React supplies a negative horizontal grab ratio, but the inverse clamps it to zero, solves for the left edge to land at the pointer x, and dispatches a horizontal move. The window should keep the original horizontal grab offset through the vertical move.
- evidence: read
- severity: medium
- size: function
- cause: exterior grab ratio clamped to pane edge
- confidence: sure

## Tilt changes the grab offset during a padded south-edge resize
- where: src/layout/warp/tilt.ts:195 (tilt)
- scenario: In a 200px-high viewport at tilt 1, use the resize hit padding to grab 4px below a window whose flat bottom is at y=100. Drag until the window's bottom approaches the viewport's near edge. The inverse treats the 4px screen offset as 6px of pane-local geometry at the starting scale of 2/3, and then scales those 6px with the pane as its depth changes. Near scale 1, the pointer sits about 6px below the edge instead of the grabbed 4px. The inverse should solve for the drawn edge at the pointer minus its original screen-space offset.
- evidence: read
- severity: low
- size: function
- cause: screen-space resize offset treated as scaled pane geometry
- confidence: sure

## Files read
src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts
<!-- done: 4 findings, files read: 5 -->
