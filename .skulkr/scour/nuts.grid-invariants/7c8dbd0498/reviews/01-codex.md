## The Windows 8 preset squeezes additional columns into the screen
- where: src/nuts/grid-scenarios.ts:712 (win8-start-screen preset)
- scenario: Load the Windows 8 preset or add more tiles to its four-row grid. With no fixed cell width or minimum width, gridGeometry divides the available width among all resolved columns and the story omits its horizontal scroller. The preset describes tiles retaining their size in a screen that grows sideways.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing fixed cell width and scroll configuration
- confidence: sure

## The fragmented Android preset supplies the wrong widget to drag
- where: src/nuts/grid-scenarios.ts:845 (android-fragmented preset)
- scenario: Drag Weather from the picker onto the fragmented page. The picker supplies a 4×2 widget that fits the two fully empty rows. The preset promises a 3×3 widget whose nine cells fit by count but cannot form a rectangle. The headless test adds that widget separately, so it never checks the preset's actual drag source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared picker hardcodes the full-page test widget
- confidence: sure

## Explicit null strategy state is replaced with initial state
- where: src/nuts/invariants.ts:25 (runScenario)
- scenario: A custom strategy uses null for a deliberately cleared selection and its initializer selects the first item. A preset with state: null preserves that value through presetScenario, but runScenario invokes initialState and lays out the first item as selected. The helper promises to initialize only when state is absent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback conflates null with absent state
- confidence: sure

## The full Android icon page accepts reorders that leave every icon in place
- where: src/nuts/grid-scenarios.ts:830 (android-full-by-count preset)
- scenario: Drag the first icon to the last slot and commit the reorder. The store changes childOrder and clears only the moved icon's explicit cell. The other 19 icons reserve their original cells before auto-placement runs, leaving the moved icon's original cell as its only possible destination. The story enables reordering but the page looks unchanged after the drop.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit coordinates on every icon override reorder
- confidence: sure

## A Grafana resize can push the bottom of the dashboard past its frame
- where: src/nuts/grid-scenarios.ts:750 (grafana-node-exporter preset)
- scenario: Extend the bottom full-width panel downward by one row. The fixed 30px rows and 8px gaps put its bottom beyond the 900px viewport, but the story supplies a viewport scroller only when the preset sets overflowMode to scroll. The panel spills out of its dashboard frame instead of scrolling within it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed-size expandable dashboard lacks scroll mode
- confidence: sure

## Serializing the grid pathology corpus removes the inputs it is meant to test
- where: src/nuts/grid-scenarios.ts:1084 (PATHOLOGICAL)
- scenario: Round-trip GRID_PATHOLOGY through JSON to share the documented JSON-safe scenario data with a test process. The NaN span and the Infinity column count both become null, so the receiving test never exercises the numeric inputs named by those fixtures. The grid termination test already needs a custom replacer and reviver to preserve them.
- evidence: read
- severity: low
- fix: src/nuts/invariants.ts
- size: design
- cause: nonfinite numbers in the JSON-safe scenario contract
- confidence: sure

## A signed seed can generate values below the requested lower bound
- where: src/nuts/invariants.ts:95 (prng)
- scenario: Seed a generated layout with the signed integer -1 and request prng(-1)(1, 4). JavaScript preserves the negative dividend's sign in both remainders, so the generator returns 0 for a requested range of 1 through 4.
- evidence: read
- severity: low
- fix:
- size: line
- cause: seed remainder is never normalized to positive state
- confidence: sure

## Files read
src/nuts/grid-scenarios.ts
src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 7 findings, files read: 3 -->
