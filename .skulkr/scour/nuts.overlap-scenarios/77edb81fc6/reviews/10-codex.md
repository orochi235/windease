## Dragging one Explorer window shifts untouched windows in the XP cascade
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:45 (CASCADE_200)
- scenario: On the initial desktop, drag the exposed title bar of `cascade-199` from (0, 0). This saves explicit coordinates and removes that window from the slot count in `placeWindows`. Untouched `cascade-200` jumps from (24, 24) to (0, 0). The cascade should assign positions at opening, and moving one window should leave the others where they were opened.
- evidence: read
- severity: medium
- size: function
- cause: initial positions remain implicit in a live cascade
- confidence: sure

## The twm icon-manager entries start behind open xterms
- where: src/nuts/overlap-scenarios/presets/twm.ts:47 (TWM_ICON_MANAGER)
- scenario: On initial load, the eight icon entries occupy x=0–160 and y=0–160. The open first xterm begins at (40, 40) on a higher layer and covers the rightmost 120 pixels of every entry from the third one down, cutting their labels and click targets to the leftmost 40 pixels even before any interaction. The preset should open with its icon-manager list visible and readable so users can identify and restore each xterm.
- evidence: read
- severity: low
- size: line
- cause: initial window positions overlap the icon-manager column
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
