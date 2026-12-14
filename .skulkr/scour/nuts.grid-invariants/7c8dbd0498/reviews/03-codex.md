## Windows 8 Start screen squeezes tiles instead of scrolling sideways
- where: src/nuts/grid-scenarios.ts:712 (PRESETS, win8-start-screen)
- scenario: Open the Windows 8 preset at its 1366×768 viewport. More tiles increase the number of columns, but the grid divides the same usable width among them and the story never mounts a horizontal scroller. The preset promises a screen that grows sideways at a fixed row count.
- evidence: read
- severity: medium
- size: function
- cause: no fixed column extent or scroll mode
- confidence: sure

## Android fragmentation preset supplies a widget that fits
- where: src/nuts/grid-scenarios.ts:185 (pixelHome)
- scenario: In android-fragmented, drag the picker’s Weather widget to the home screen. The bottom two rows are both empty, so its 4×2 span fits. The documented 3×3 drop that passes the area check and fails shape placement can only be tried by synthesizing a widget, as the unit test does.
- evidence: read
- severity: low
- size: function
- cause: shared picker always supplies a 4×2 widget
- confidence: sure

## Flattened grid scenarios use the whole preset viewport for nested containers
- where: src/nuts/grid-scenarios.ts:1051 (presetGridScenarios)
- scenario: Run the flattened win10-start-6/productivity scenario. Its six columns are sized using the full 760px viewport. In the live preset the parent strip allocates only 356px to the group before its chrome. The flattened scenario tests different tile geometry and gives a strategy more than twice the available width.
- evidence: read
- severity: medium
- size: function
- cause: child viewport omitted when projecting the scenario
- confidence: sure

## The fragmented Android home screen changes its cell heights when a widget lands
- where: src/nuts/grid-scenarios.ts:155 (pixelHome)
- scenario: Open android-fragmented. The clock ends at the third row, so the default grid fill divides the page height across three rows despite the advertised five-row workspace. Drop the 4×2 Weather widget from the picker and it lands in the bottom two rows. Existing icons and the clock shrink as the strategy adds those rows. A fixed 4×5 workspace should already reserve them.
- evidence: read
- severity: medium
- size: line
- cause: row cap without reserving empty rows
- confidence: sure

## runScenario replaces an explicit null strategy state with the seed
- where: src/nuts/invariants.ts:25 (runScenario)
- scenario: Test a custom strategy typed with state `{ activeId: string } | null`, where null means no active pane and initialState picks the first pane. Passing a JSON scenario with `state: null` shows that first pane because the runner calls initialState. The scenario explicitly supplied a state and should exercise the no-active-pane case.
- evidence: read
- severity: medium
- size: line
- cause: nullish fallback treats explicit null as absent
- confidence: sure

## A signed seed can make prng return below the requested range
- where: src/nuts/invariants.ts:95 (prng)
- scenario: Seed the exported fixture generator with a signed integer such as -1, as can come from a signed 32-bit hash. The first `prng(-1)(0, 9)` returns -1 because JavaScript remainder preserves the sign. Using it to choose one of ten fixture items reads outside the array.
- evidence: read
- severity: low
- size: line
- cause: seed remainder is not normalized to positive generator state
- confidence: sure

## Files read
src/nuts/grid-scenarios.ts
src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 6 findings, files read: 3 -->
