## Xcode covers the recovered Mail and Slack title bars
- where: src/nuts/overlap-scenarios/presets/macos-unplugged.ts:46 (UNPLUGGED_MONITOR)
- scenario: Open the unplugged-monitor preset. Clamping puts the 1600×1000 Xcode window at (0, 0), covering the entire 1280×800 viewport. Its later position in child order puts it above Mail and Slack, hiding their recovered title bars. Dragging Xcode cannot uncover them because clamp fixes both oversized axes at zero. The preset should leave the recovered title bars reachable on load.
- evidence: read
- severity: medium
- size: line
- cause: oversized window seeded above the recovered windows
- confidence: sure

## FancyZones seeds both draggable windows in the same corner
- where: src/nuts/overlap-scenarios/presets/fancyzones.ts:54 (FANCYZONES)
- scenario: On load, Edge and VS Code both use floating's bottom-left default anchor. VS Code paints over Edge, covering all but the top 20 pixels and rightmost 20 pixels of Edge. In particular it covers the bottom of Edge's 24px drag handle across most of its width. Give the windows distinct initial positions so each opens with its own visible title bar and handle.
- evidence: read
- severity: low
- size: line
- cause: shared default anchor and no saved positions
- confidence: sure

## FancyZones instructions imply Shift controls zone visibility
- where: src/nuts/overlap-scenarios/presets/fancyzones.ts:33 (FANCYZONES)
- scenario: Open the preset and try the described Shift gesture. The three zones are already visible and a plain drag snaps to them. The shown description should distinguish the product's Shift gesture from the demo's always-visible zones and unmodified drag.
- evidence: read
- severity: low
- size: line
- cause: displayed instructions omit the demo's gesture
- confidence: sure

## The twm preset starts with eight iconified xterms rather than twelve
- where: src/nuts/overlap-scenarios/presets/twm.ts:35 (TWM_ICON_MANAGER)
- scenario: Open the icon-manager preset to exercise the stated dozen rows. The initializer creates twelve xterms but leaves 1, 4, 7 and 10 open, so the icon manager starts with eight rows. The stress description should give the actual number of iconified windows.
- evidence: read
- severity: low
- size: line
- cause: stress text counts all xterms as iconified
- confidence: sure

## The cascade description overstates title-bar visibility after a wrap
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:33 (CASCADE_200)
- scenario: At the designed viewport, window 19 wraps onto window 1 at (0, 0), and paints above it, fully hiding its title bar. The initial 200-window layout repeats positions every 18 windows. The description should limit the visibility claim to a single pass and explain that wrapping covers earlier windows.
- evidence: read
- severity: low
- size: line
- cause: description ignores that wrapping reuses occupied positions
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

<!-- done: 5 findings, files read: 16 -->
