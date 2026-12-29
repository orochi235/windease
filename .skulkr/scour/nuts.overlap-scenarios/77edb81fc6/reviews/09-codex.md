## Raising Xcode in the unplugged-monitor preset blocks pointer access to every other window
- where: src/nuts/overlap-scenarios/presets/macos-unplugged.ts:29 (UNPLUGGED_MONITOR)
- scenario: Click Xcode's exposed title bar. Click-to-raise puts its 1600×1000 box at (0, 0) above the entire 1280×800 desktop. The fitted story clips its right and bottom resize handles, and `clamp: 'all'` prevents its title bar or its top and left resize edges from moving inward. With no minimize or depth control, the pointer cannot expose or select any of the other recovered windows.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: oversized raised window with no reachable pointer control to lower or minimize it
- confidence: sure

## A single open twm window can cover every icon-manager restore control
- where: src/nuts/overlap-scenarios/presets/twm.ts:47 (TWM_ICON_MANAGER)
- scenario: Drag the 164×164 xclock window from (850, 10) to (0, 0). The eight 160×20 xterm entries occupy (0, 0) through (160, 160) and the desktop wrapper paints xclock above both the entries and their restore hit areas. Every entry disappears behind xclock and clicking the icon manager cannot restore any xterm until xclock is moved or minimized.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: design
- cause: the icon manager uses the desktop's background icon layer
- confidence: sure

## Dragging windows below fitted desktops leaves their controls outside the visible frame
- where: src/nuts/overlap-scenarios/presets/gimp.ts:43 (GIMP_MULTIWINDOW)
- where: src/nuts/overlap-scenarios/presets/macos9.ts:57 (MACOS9_WINDOWSHADE)
- where: src/nuts/overlap-scenarios/presets/twm.ts:48 (TWM_ICON_MANAGER)
- where: src/nuts/overlap-scenarios/presets/win31.ts:78 (WIN31_ICONS)
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:39 (CASCADE_200)
- scenario: Drag an open window by its title bar into the story's readout below the desktop, far enough that the window's top passes the desktop's bottom. These presets save that position without clamping. The story fits and clips the desktop without a scroll surface for its overflow, so the window disappears and its title bar cannot be dragged back with the pointer. For example, this can hide GIMP's Toolbox during an ordinary move.
- evidence: read
- severity: medium
- fix: same files
- size: line
- cause: drag enabled without reachable-title-bar constraints in a fitted story
- confidence: sure

## Files read

src/nuts/overlap-scenarios/helpers.ts
src/nuts/overlap-scenarios/index.ts
src/nuts/overlap-scenarios/pathological.ts
src/nuts/overlap-scenarios/presets/amiga.ts
src/nuts/overlap-scenarios/presets/chrome.ts
src/nuts/overlap-scenarios/presets/fancyzones.ts
src/nuts/overlap-scenarios/presets/figma.ts
src/nuts/overlap-scenarios/presets/gimp.ts
src/nuts/overlap-scenarios/presets/index.ts
src/nuts/overlap-scenarios/presets/macos-unplugged.ts
src/nuts/overlap-scenarios/presets/macos9.ts
src/nuts/overlap-scenarios/presets/photoshop.ts
src/nuts/overlap-scenarios/presets/twm.ts
src/nuts/overlap-scenarios/presets/win31.ts
src/nuts/overlap-scenarios/presets/xp-cascade.ts
src/nuts/overlap-scenarios/strategies.ts

<!-- done: 3 findings, files read: 16 -->
