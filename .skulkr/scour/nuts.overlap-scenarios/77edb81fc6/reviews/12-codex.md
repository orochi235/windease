## The collapsed desktop fixture masks loss of overflow from cascaded windows
- where: src/nuts/overlap-scenarios/pathological.ts:35 (DESKTOP_PATHOLOGY)
- scenario: Run desktop-container-0x0. The saved window a and the unsaved window b both land at (0, 0) with size 300×200 because only unsaved windows consume cascade slots. If overflow from b is omitted, the fixture still yields the expected 300×200 from a alone. Give b a distinct extent that determines at least one overflow axis so the case exercises overflow from both placement paths.
- evidence: read
- severity: low
- fix: src/layout/desktop.exotic.test.ts
- size: line
- cause: identical bounds for saved and cascaded fixtures
- confidence: sure

## The XP cascade restarts early when an unsaved window is added
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:56 (CASCADE_200)
- scenario: Load the preset and register and show another 480×360 Explorer window without a saved position. Window 200 is at (24, 24), so the next window is due at (48, 48) in the 18-slot sequence. It lands at (0, 0) because all 200 seed windows have explicit positions, which desktop's cascade never counts.
- evidence: read
- severity: low
- fix: src/layout/desktop.exotic.test.ts
- size: function
- cause: precomputed positions bypass cascade slot counting
- confidence: sure

## The twm preset describes a complete window list but lists only minimized windows
- where: src/nuts/overlap-scenarios/presets/twm.ts:37 (TWM_ICON_MANAGER)
- scenario: Open the preset and look for xclock, xload or xterm 1 in the icon manager. Each has an open window and no list entry, despite the description saying the manager lists each application window. Restoring xterm 2 also removes its entry because the preset uses the desktop's minimized-window icon layer.
- evidence: read
- severity: low
- size: line
- cause: description promises full icon-manager behavior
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
