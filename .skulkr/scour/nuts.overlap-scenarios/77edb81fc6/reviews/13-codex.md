## Chrome's active tab opens outside the visible frame on narrow screens
- where: src/nuts/overlap-scenarios/presets/chrome.ts:5 (CHROME_CSS)
- scenario: Open the 150-tab preset in a 768px-wide browser. The story keeps the preset's 1024px layout and the absolutely positioned tab strip spans that full width. The active-tab scroll code brings Tab 150 to the right edge of the strip, while the outer frame starts at scrollLeft 0 and clips that edge. The active tab and its close button are offscreen even after the strip scrolls, contrary to the preset's description.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: active-tab scrolling measures the inner strip without its clipping frame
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
