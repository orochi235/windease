## Open xterms cover the labels and click targets of the TWM icon-manager rows
- where: src/nuts/overlap-scenarios/presets/twm.ts:64 (TWM_ICON_MANAGER)
- scenario: Open the preset and click the middle of the xterm 5 row at (80, 50) to restore it. The row spans x=0–160 and y=40–60, but the open xterm 1 starts at (40, 40) and paints over it, so the click hits xterm 1. The same overlap covers the right ends of the labels from that row down. The initial positions should leave the icon-manager entries readable and clickable.
- evidence: read
- severity: low
- fix: src/layout/desktop.exotic.test.ts
- size: line
- cause: open window cascade starts inside the icon column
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
