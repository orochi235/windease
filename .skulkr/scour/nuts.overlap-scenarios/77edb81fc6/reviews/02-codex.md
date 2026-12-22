## The cascade preset promises that all title bars remain visible after wrapping
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:31 (CASCADE_200)
- scenario: Load the 200-window preset at 1024×768. Window 19 wraps to (0, 0) and paints over window 1 at the same size and position, hiding its title bar. The preset description promises that the cascade keeps every title bar visible, and its stress text says it runs off the container 200 times, although the fixture wraps once per 18 slots.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preset copy conflates window count with wraps and overlooks reused slots
- confidence: sure

## The twm preset advertises twelve iconified xterms but creates eight
- where: src/nuts/overlap-scenarios/presets/twm.ts:35 (TWM_ICON_MANAGER)
- scenario: Load the preset to inspect the advertised dozen icon-list entries. Of the twelve xterms created, four start open (1, 4, 7 and 10), so the grid receives eight iconified xterms. The fixture description should give the initial iconified count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stress text uses the total xterm count
- confidence: sure

## The FancyZones preset describes a Shift gesture its demo does not implement
- where: src/nuts/overlap-scenarios/presets/fancyzones.ts:33 (FANCYZONES)
- scenario: Open the FancyZones story and follow the displayed description by pressing and releasing Shift during a drag. All three zones are already visible before dragging, and releasing the window over a zone fills it even when Shift was never pressed, as the story's Playwright case does. The displayed description should explain the demo's gesture alongside the product's Shift gesture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: product gesture described without the demo's interaction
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
