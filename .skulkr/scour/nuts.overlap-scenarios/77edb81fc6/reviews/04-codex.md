## FancyZones omits the wider center of its priority grid
- where: src/nuts/overlap-scenarios/presets/fancyzones.ts:40 (FANCYZONES)
- scenario: Pick FancyZones and drag Edge into the center zone → the snapped window is the same width as it would be in either side zone because the preset splits the desktop into three equal grid columns. The named priority grid should give the center zone more width.
- evidence: read
- severity: low
- fix: src/nuts/overlap-scenarios/presets/fancyzones.ts
- size: line
- cause: uniform grid tracks for unequal zones
- confidence: sure

## The XP cascade starts with most title bars covered
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:39 (CASCADE_200)
- scenario: Open the preset → windows 1 and 19 have identical positions and sizes, and the pattern repeats every 18 windows. With later windows painted in front, only the last occupant of each position has an exposed title bar. The description promises every title bar remains visible, but users must move covering windows before they can grab earlier ones.
- evidence: read
- severity: low
- fix: src/nuts/overlap-scenarios/presets/xp-cascade.ts
- size: line
- cause: wrapped slots reuse positions without an exposure offset
- confidence: sure

## The twm preset starts with eight iconified xterms while advertising twelve
- where: src/nuts/overlap-scenarios/presets/twm.ts:35 (TWM_ICON_MANAGER)
- scenario: Open the twm preset to exercise the advertised dozen iconified terminals → four of its twelve terminals start as full windows because indices 0, 3, 6 and 9 bypass minimization. The icon manager starts with eight entries.
- evidence: read
- severity: low
- fix: src/nuts/overlap-scenarios/presets/twm.ts
- size: line
- cause: stress description counts all terminals as iconified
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
