## A newly opened Explorer window restarts the cascade early
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:55 (CASCADE_200)
- scenario: Load the 200-window preset with presetToStore, then register and show another 480×360 Explorer window under cascade-desktop without x/y, as for a new cascaded window. The first 200 windows have explicit coordinates, so placeWindows never counts them toward its cascade slot. Window 201 opens at (0, 0) even though the current run has only used (0, 0) and (24, 24) and should continue at (48, 48).
- evidence: read
- severity: low
- size: design
- cause: pre-positioned fixture windows do not advance the live cascade
- confidence: sure

## The twm preset describes a persistent list but removes entries on restore
- where: src/nuts/overlap-scenarios/presets/twm.ts:36 (TWM_ICON_MANAGER)
- scenario: Open the preset and click the row for xterm 2. The desktop restores the window and removes its row because only minimized windows enter the grid. The description says the icon manager lists each application window, which implies the restored xterm still has a row. The description should tell the reader that the demo lists minimized windows only.
- evidence: read
- severity: low
- size: line
- cause: description omits the minimized-only behavior of the demo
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
