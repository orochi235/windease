## Chrome's inactive tabs have too little room to display their titles
- where: src/nuts/overlap-scenarios/presets/chrome.ts:7 (CHROME_CSS)
- scenario: Open the 150-tab preset at its 1024px viewport and scroll to pick a particular inactive tab. The inactive tabs shrink to the shared 28px minimum. Their close buttons take 16px and their label padding takes 8px, leaving 4px for text. The strip scrolls, but users still cannot distinguish inactive tabs by title. Give the labels enough width to identify the tabs while preserving horizontal scrolling.
- evidence: read
- severity: medium
- fix: src/nuts/overlap-scenarios/presets/chrome.ts
- size: line
- cause: Shared tab minimum does not account for the close button and label padding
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
