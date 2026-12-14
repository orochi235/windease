## Shrinking a move-locked window can move its leading edge
- where: src/layout/desktop/dispatch.ts:76 (resizeWindow)
- scenario: With clamp all, a 100px-wide window saved at x=180 displays at x=100 in a 200px desktop. Lock move and pull its right edge 20px left. Dispatch saves only the new width, so the next layout clamps the saved x to 120. The left edge moves and the right edge stays at 200 when it should move to 180.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: resize bounds omit size-dependent clamping of a locked origin
- confidence: sure

## Toggling window depth clears its saved icon cell
- where: src/layout/desktop/dispatch.ts:123 (dispatchDesktop)
- scenario: In a desktop with a grid icon layer, assign a minimized window a grid cell and restore it to a window. Click depth while another window is present. The reorder clears the carried cell, and the next minimization flows the icon into a different cell. The depth action should preserve the icon's saved placement.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: line
- cause: depth uses ordinary reorder with cell clearing
- confidence: sure

## Locked resize corners can leave no room for window controls
- where: src/layout/desktop/layout.ts:145 (composeDesktop)
- scenario: Give a 24px-wide window default-size resize handles, a close control, and lock.resize. The two 12px top corners take all title-band room in the control calculation. The host suppresses the locked corners, but the close button is missing even though the whole band is available.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: line
- cause: hidden resize corners reserve title-band space
- confidence: sure

## Toggling depth swaps the on-screen positions of cascaded windows
- where: src/layout/desktop/place.ts:113 (placeWindows)
- scenario: Show two windows without stored positions and enable the depth control. The back window displays at (0, 0) and the front at (24, 24). Click depth on the front window. Both exchange positions because cascade slots are assigned in the same order used for depth. This also moves a window with lock.move, even though the control is supposed to change its stacking rank.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: design
- cause: cascade position and stacking rank share child order
- confidence: sure

## Window drop previews report rejection for accepted window drops
- where: src/layout/desktop/strategy.ts:110 (desktopStrategy)
- scenario: Drag an ordinary sized window into desktopStrategy(gridStrategy). canAccept returns true and the draft shows its window rect, but desktopGeometry omits the preview from the icon grid because the incoming item is a window. The forwarded preview has no accepted result and reports false, so ContainerHost marks the layout as non-preview and the React binding does not identify the preview source.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: window preview acceptance is delegated to the icon layer
- confidence: sure

## A full icon grid refuses an incoming window that the desktop can shade
- where: src/layout/desktop/strategy.ts:149 (desktopStrategy)
- scenario: Drag a minimized window with a preferred size into a desktop configured with minimize icon and an inner grid capped at one item, where an explicit icon already occupies that slot. The desktop rejects the drop at canAccept. When the window arrives through a store move, the same desktop can display it as a shade above the full grid.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: icon capacity veto ignores the shaded fallback
- confidence: sure

## The config checker rejects a working flat icon overflow setting
- where: src/layout/desktop/strategy.ts:91 (desktopStrategy)
- scenario: Use the documented flat form with desktopStrategy(gridStrategy) and config { cols: 2, overflowMode: 'unplaced' }. The inner grid reads that mode and uses it, but ContainerHost reports the working setting as invalid because the desktop's config spec replaced the grid's accepted values for the shared key.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: function
- cause: shared flat option validation only uses the outer schema
- confidence: sure

## DesktopConfig omits the documented raise option
- where: src/layout/desktop/config.ts:21 (DesktopConfig)
- scenario: Type a desktop config with satisfies DesktopConfig and set raise: 'click' as the desktop documentation describes. TypeScript rejects the field as unknown even though desktopStrategy's config spec and the store both support it.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: public config interface omits a supported key
- confidence: sure

## The desktop strategy API comment says the strategy cannot drag windows
- where: src/layout/desktop/strategy.ts:39 (desktopStrategy)
- scenario: A caller reading the exported factory's API comment is told that every position must be written by the host. With drag: true and affordances enabled, the strategy emits title-band handles and dispatch proposes x and y patches itself.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: API comment predates desktop gesture support
- confidence: sure

## A full icon layer is traced as a missing icon layer
- where: src/layout/desktop/place.ts:103 (placeWindows)
- scenario: Set minimize to icon and cap the inner grid at one item. With an existing explicit icon, minimizing another window makes it a shade and emits the trace saying there is no icon layer. The layer exists and still displays its icon, so the trace gives the wrong reason for the shade.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: line
- cause: distinct shade fallback reasons share one trace
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 10 findings, files read: 8 -->
