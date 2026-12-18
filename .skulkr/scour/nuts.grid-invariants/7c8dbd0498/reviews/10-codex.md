## runScenario accepts saved state incompatible with the strategy
- where: src/nuts/invariants.ts:32 (runScenario)
- scenario: Follow the README's custom-strategy example with the ratio strategy and two nonempty items from src/layout-types.stateful.test.ts. A scenario carrying state: {} from another strategy typechecks, bypasses initialState, and throws at state.ratios[i]. The runner should require state compatible with the selected strategy or require the caller to narrow it before layout.
- evidence: read
- severity: medium
- fix: src/nuts/index.test.ts
- size: design
- cause: scenario state is unknown and asserted as the strategy's state
- confidence: sure

## malformedRects overlooks invalid dimensions in a turned placement
- where: src/nuts/invariants.ts:52 (malformedRects)
- scenario: A custom strip tested through the documented windease/nuts workflow reserves a valid 12px slot for a rotated pane but computes its drawn width as slot width minus 16px for chrome. A placement with turn: { deg: 90, w: -4, h: 10 } passes malformedRects even though placedPaneStyle in src/react/useContainerLayout.ts uses that negative width directly. The checker should report the placement's id.
- evidence: read
- severity: low
- size: function
- cause: validation only reads the reserved box
- confidence: sure

## Files read
src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 2 findings, files read: 2 -->
