## The Figma canvas offers scrolling but no canvas zoom
- where: src/nuts/overlap-scenarios/presets/figma.ts:22 (FIGMA_CANVAS)
- scenario: Open Figma canvas and try to zoom out to see the 3,200px User flows frame or navigate toward Archive. The preset enables scrolling and dragging, and PresetView mounts it with scrollRef and no view-scale input or zoom gesture. The canvas stays at one layout pixel per screen pixel instead of providing the zoom described for the canvas.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: the scrollable preset has no zoom binding
- confidence: sure

## The visible minimize boxes extend into resize handles
- where: src/nuts/overlap-scenarios/presets/twm.ts:53 (TWM_ICON_MANAGER)
- scenario: Click the right side of the minimize glyph on xclock or the shaded minimize box on Windows 3.1's File Manager. The shared chrome positions a 20px glyph against the right border. With all resize edges enabled, controlAffordances moves and shrinks the actual click box to clear the north and east resize handles. Visible pixels of the minimize box therefore hit resize, leaving the window open on a click and resizing it if the pointer moves.
- evidence: read
- severity: medium
- fix: src/nuts/overlap-scenarios/presets/win31.ts, src/react/stories/ExoticDesktop.stories.tsx, src/react/stories/exotic-desktop.css
- size: function
- cause: painted glyph geometry is independent of the click affordance
- confidence: sure

## The XP cascade keeps its original wrap points at other viewport sizes
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:56 (CASCADE_200)
- scenario: Run presetScenario(CASCADE_200, 'cascade-desktop', { w: 800, h: 600 }) and lay it out with the registered desktop strategy. A 480×360 window steps by 24px, so the 12th window would exceed the bottom and should restart at (0, 0). Its saved position is (264, 264), which bypasses the strategy's wrapping branch and survives bar clamping. The run still restarts at window 19 even though the viewport changed.
- evidence: read
- severity: low
- size: design
- cause: saved coordinates encode the wrap count of one viewport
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
