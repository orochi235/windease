## The overlap strategy registry resolves inherited names as strategies
- where: src/nuts/overlap-scenarios/strategies.ts:10 (OVERLAP_STRATEGIES)
- scenario: A headless host resolves a custom preset's string strategy ID with `const strategy = OVERLAP_STRATEGIES[id]` and calls `strategy.layout(...)` after checking that the strategy exists. For a preset naming a custom strategy `constructor`, the overlap registry returns the inherited Object constructor and the call throws. A registry that has no entry for the ID should return undefined, as it does for `grid`.
- evidence: read
- severity: low
- size: line
- cause: inherited object properties exposed through registry lookup
- confidence: sure

## The overlap strategy registry accepts state that its strategies cannot read
- where: src/nuts/overlap-scenarios/strategies.ts:10 (OVERLAP_STRATEGIES)
- scenario: A headless caller looks up `desktop`, checks it exists, and lays out an empty 800×600 container with `state: undefined` because desktop has no wrapped strategy. This typechecks against the advertised unknown state, then desktop geometry throws reading `state.inner`. The registry type should require the state produced by the selected strategy or provide a layout entry point that initializes it.
- evidence: read
- severity: low
- size: design
- cause: strategy state input erased to unknown
- confidence: sure

## The 150-tab preset hides the labels users need to identify inactive tabs
- where: src/nuts/overlap-scenarios/presets/chrome.ts:4 (CHROME_CSS)
- scenario: Open the preset and scroll back to find an inactive tab such as Tab 149. The preset's 150 tabs force inactive tabs to the shared 28px minimum even on a wide frame. The 16px close button and 8px label padding leave only 4px for the text, which is clipped without a tooltip. The tab needs a readable label or a way to see its title before selecting it.
- evidence: read
- severity: low
- size: line
- cause: inactive tab minimum width excludes its label's text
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
