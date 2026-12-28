## Fitted desktop presets let a drag strand windows offscreen
- where: src/nuts/overlap-scenarios/presets/macos9.ts:57 (MACOS9_WINDOWSHADE)
- scenario: Grab Calculator by its title bar and release 30 layout pixels below the bottom of the fitted desktop, over the readout. The desktop strategy saves the new y without clamping it, and the fitted story clips the entire window with no scrolling or way to grab it again. The same gesture works on open windows in the GIMP, twm, Win31 and XP presets, whose mechanics also enable dragging without keeping the title band within reach.
- evidence: read
- severity: medium
- fix: src/nuts/overlap-scenarios/presets/gimp.ts, src/nuts/overlap-scenarios/presets/twm.ts, src/nuts/overlap-scenarios/presets/win31.ts, src/nuts/overlap-scenarios/presets/xp-cascade.ts
- size: line
- cause: unrestricted window positions on clipped desktops
- confidence: sure

## An ordinary window can cover the entire twm icon manager
- where: src/nuts/overlap-scenarios/presets/twm.ts:45 (TWM_ICON_MANAGER)
- scenario: The eight xterm restore rows occupy x=0–160 and y=0–160. Drag the open 484×316 xterm 1 from (40, 40) to (0, 0). Every row and its restore hit target are now behind xterm 1 because the preset implements the manager as desktop background icons. Clicking where an iconified xterm is listed can no longer restore it until the covering window is moved again.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: design
- cause: icon manager rows share the desktop background layer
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

<!-- done: 2 findings, files read: 16 -->
