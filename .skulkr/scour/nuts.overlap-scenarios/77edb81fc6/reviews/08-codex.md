## Raising recovered Xcode covers every other window on the laptop
- where: src/nuts/overlap-scenarios/presets/macos-unplugged.ts:36 (UNPLUGGED_MONITOR)
- scenario: Open the preset and click the visible Xcode title bar. Click-to-raise puts its 1600×1000 rect at the top of the stack, and whole-window clamping fixes it at (0, 0) in the 1280×800 viewport. Xcode now covers every other title bar and cannot be dragged aside, defeating the preset's promise that the recovered title bars are reachable.
- evidence: read
- severity: medium
- size: function
- cause: oversized click-to-raise window is clamped over the entire viewport
- confidence: sure

## The twm preset lets an xterm cover its own icon manager
- where: src/nuts/overlap-scenarios/presets/twm.ts:47 (TWM_ICON_MANAGER)
- scenario: Drag the initially open xterm 1 from (40, 40) to (0, 40). Its 484×316 rect covers the full 160px width of the icon column from y=40 down, hiding six of the eight minimized xterm rows and intercepting clicks intended to restore them. The preset's icon-manager rows need to stay available for click-to-restore.
- evidence: read
- severity: medium
- size: design
- cause: the icon manager uses a grid painted beneath movable windows
- confidence: sure

## The zero-size floating fixture exercises only one corner
- where: src/nuts/overlap-scenarios/pathological.ts:67 (FLOATING_PATHOLOGY)
- scenario: Run the exported floating-container-0x0 fixture with runScenario and the registry's floating strategy. The fixture has one item, empty options and no saved state, so initialState seeds only bottom-left. The other three corner paths are absent even though the fixture advertises every corner. The exotic test covers them by constructing its own state outside the fixture.
- evidence: read
- severity: low
- fix: src/layout/floating.exotic.test.ts
- size: function
- cause: corner inputs live in the test instead of the exported fixture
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
