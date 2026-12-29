## The overlap strategy registry returns inherited properties for unknown strategy IDs
- where: src/nuts/overlap-scenarios/strategies.ts:10 (OVERLAP_STRATEGIES)
- scenario: A caller uses the exported registry as the strategy lookup for a container whose string strategy ID is `constructor`. Looking it up returns the inherited Object constructor, which passes a presence check and throws when the host calls its missing `layout` method. The lookup should report a missing strategy just as it does for other unregistered IDs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prototype-bearing registry
- confidence: sure

## Windows 3.1 minimized applications render as text without their icon artwork
- where: src/nuts/overlap-scenarios/presets/win31.ts:51 (WIN31_CSS)
- scenario: Open the Windows 3.1 preset. Main shows the preset's pictogram above its label, while every minimized application, including Clock, shows only its name. The story renders minimized windows as `xd-icon--window` without the `xd-icon` class, so they get the shared column styling but miss the pictogram selector.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pictogram selector omits minimized windows
- confidence: sure

## The XP cascade restarts when a new Explorer window is added to the seeded desktop
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:56 (CASCADE_200)
- scenario: Build the XP preset and add a 480×360 Explorer window through the store with no saved coordinates. Both of the last two seeded windows are positioned explicitly, as are the other 198, so the desktop starts its implicit slot counter at zero and puts window 201 at (0, 0). The preset's 18-slot sequence calls for (48, 48) after window 200 at (24, 24). The explicit seeds match the initial layout while losing the position of the next new window in the cascade.
- evidence: read
- severity: low
- fix: src/layout/desktop/place.ts
- size: design
- cause: seeded positions bypass the cascade counter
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
