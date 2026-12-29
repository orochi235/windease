## The overlap strategy registry returns inherited properties as strategies
- where: src/nuts/overlap-scenarios/strategies.ts:10 (OVERLAP_STRATEGIES)
- scenario: A host uses the same getStrategy lookup as the floating tests and encounters a container whose string strategy ID is `constructor`. The registry returns the inherited Object constructor, so the caller's missing-strategy check succeeds and trying to use its layout method throws. An unregistered ID should resolve to undefined.
- evidence: read
- severity: low
- fix: src/nuts/overlap-scenarios/strategies.ts
- size: line
- cause: prototype-backed registry with unrestricted string lookup
- confidence: sure

## The XP preset restarts the cascade when a new window is added after the seeded 200
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:56 (CASCADE_200)
- scenario: Load the preset and append a 480×360 Explorer window with no saved position, using the store's normal registration and show calls. Window 200 is at (24,24), so the next window in the described cascade belongs at (48,48). The new window opens at (0,0) because all 200 preseeded windows have explicit coordinates and the desktop only advances the automatic cascade for windows without them.
- evidence: read
- severity: low
- fix: src/nuts/overlap-scenarios/presets/xp-cascade.ts, src/layout/desktop/place.ts
- size: design
- cause: saved positions carry no cascade slot history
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
