## Open xterms cover the twm icon manager's restore controls
- where: src/nuts/overlap-scenarios/presets/twm.ts:47 (TWM_ICON_MANAGER)
- scenario: Open the preset and try to restore xterm 5 by clicking the middle of its row. Its row spans x=0–160 and y=60–80, but the open xterm 1 starts at (40,40), spans 484×316, and paints over the row and its restore affordance. Drag xterm 1 to x=0 and the covered rows have no clickable area at all. The icon manager should let the user click a listed xterm to restore it.
- evidence: read
- severity: medium
- size: design
- cause: the icon manager is laid out underneath the windows on the same surface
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

<!-- done: 1 findings, files read: 16 -->
