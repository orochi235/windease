## The XP preset bypasses viewport-aware cascade wrapping for all 200 windows
- where: src/nuts/overlap-scenarios/presets/xp-cascade.ts:56 (CASCADE_200)
- scenario: Run the preset at 1024×720 using the viewport argument to `presetScenario`. At a 24px step, window 17 would be the first whose 360px body crosses the bottom, so the configured wrapping cascade would put it at (0, 0). Its explicit placement instead leaves it at (384, 384), where its bottom extends 24px beyond the viewport. The desktop only consults `cascade` and `wrap` when the item lacks a valid saved position, so the preset exercises neither option for its initial windows.
- evidence: read
- severity: low
- fix: src/layout/desktop.exotic.test.ts
- size: function
- cause: precomputed coordinates override the strategy's cascade
- confidence: sure

## The overlap registry returns inherited object members for unknown strategy IDs
- where: src/nuts/overlap-scenarios/strategies.ts:10 (OVERLAP_STRATEGIES)
- scenario: A host uses the direct lookup pattern from `floating.exotic.test.ts`, `getStrategy: (id) => OVERLAP_STRATEGIES[id]`. Looking up the unregistered string `constructor` returns the built-in Object function as if it were a strategy. A truthiness guard passes and calling its `layout` throws. The React strategy provider builds a Map from the same entries and correctly treats that ID as missing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dictionary inherits Object.prototype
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
