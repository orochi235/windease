## The scenario runner discards an explicit null state
- where: src/nuts/invariants.ts:25 (runScenario)
- scenario: In the documented custom-strategy workflow, pass a JSON-safe scenario with `state: null` to a strategy whose initial state selects a pane and whose null state means no pane selected. The runner selects the initial pane because it treats null as omitted. It should pass the explicit state through to layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback for an optional field
- confidence: sure

## Negative PRNG seeds generate values below the requested range
- where: src/nuts/invariants.ts:95 (prng)
- scenario: Use the exported generator to reproduce a case with integer seed -1 and request `prng(-1)(1, 4)`. The first state is -48271 and the returned value is -2. The generator should produce a repeatable integer between 1 and 4 for that seed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: seed normalization preserves a negative remainder
- confidence: sure

## The Windows 8 Start preset squeezes tiles instead of scrolling sideways
- where: src/nuts/grid-scenarios.ts:712 (PRESETS, win8-start-screen)
- scenario: Open the Windows 8.1 Start preset at its 1366×768 viewport. The four-row cap lets reservation add columns, but the default squeeze mode divides the same available width among those columns. The story also mounts its scroll frame only for `overflowMode: 'scroll'`. The announced sideways-scroll case should preserve a tile-width floor and expose the extra columns through horizontal scrolling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing scroll configuration and minimum track width
- confidence: sure

## A partially filled Pixel workspace changes its row sizes when an app lands
- where: src/nuts/grid-scenarios.ts:155 (pixelHome)
- scenario: Open android-fragmented, which initially occupies rows 0–2. Drag Recorder from the picker to the page to fill the last slot in row 0, then drag a hotseat app to the page. That app lands in row 3. Grid switches from dividing the workspace height over three rows to dividing it over four, so the existing clock and row positions shift. The fixture describes a five-row workspace whose empty rows should keep their space before and after the drops.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the row cap is set with the default fill behavior
- confidence: sure

## Dragging an icon within the full Pixel workspace leaves it in its original cell
- where: src/nuts/grid-scenarios.ts:155 (pixelHome)
- scenario: Open android-full-by-count and drag app-1 to another icon's slot. The fixture enables order-based reordering. Reordering clears app-1's explicit cell, but the other 19 apps reserve their original cells before auto-placement, leaving app-1 in its original slot. The advertised icon drag should produce a positional change or a defined drop outcome on the target icon.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine.ts
- size: design
- cause: order-based drops on a fully explicit cell layout
- confidence: sure

## The fragmented Android story has no widget that exercises its advertised rejection case
- where: src/nuts/grid-scenarios.ts:845 (PRESETS, android-fragmented)
- scenario: Open android-fragmented and try the stated 3×3 widget drop. The shared picker offers Recorder and a 4×2 Weather widget. The 4×2 fits in the two wholly empty rows, while the 1×1 also fits. The layout test has to synthesize the missing 3×3 widget to exercise nine free cells without a usable rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the shared picker omits the fixture-specific incoming span
- confidence: sure

## Flattened grid scenarios give nested containers the root viewport
- where: src/nuts/grid-scenarios.ts:1051 (presetGridScenarios)
- scenario: Read the win10-start-6/productivity scenario from the exported collection. It gets the full 760×560 preset viewport because the flattening call omits the size argument. In the preset tree, the parent strip allocates only 356px of width to this group after padding and the gap. Running a strategy on the flattened scenario therefore exercises much wider tiles than the same fixture in the tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening bypasses parent layout geometry
- confidence: sure

## Files read

src/nuts/grid-scenarios.ts
src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 7 findings, files read: 3 -->
