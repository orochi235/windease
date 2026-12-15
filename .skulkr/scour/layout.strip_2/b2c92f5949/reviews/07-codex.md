## Focus succession can select a zero-width strip pane
- where: src/layout/strip/strategy.ts:58 (shownChildren)
- scenario: In a horizontal fill strip, put a focused pane before a focusable pane closed with the documented `placement.size: { w: 0 }` pattern, followed by another open focusable pane. Hide the focused pane. The closed pane is still returned as shown because the extent filter only reads the collapse policy, so focus succession selects it ahead of the open pane even though its rendered width is zero.
- evidence: read
- severity: medium
- size: function
- cause: visibility projection ignores resolved strip extents
- confidence: sure

## Unplaced strip focus succession ignores content measurements
- where: src/layout/strip/strategy.ts:56 (shownChildren)
- scenario: In a hosted 300px strip with `overflowMode: 'unplaced'`, put focused A first, then nonfocusable B with a measured content width of 220px, then focusable C and D at 100px each. When A hides, the new render admits B and withholds C and D. Focus projection instead admits C and D because it sees B without its measurement, so succession can focus a pane that the strip withholds.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/index.ts
- size: design
- cause: projected items omit the measurements used for width admission
- confidence: sure

## A trailing reveal can intercept presses on the visible resize seam
- where: src/layout/strip/handles.ts:109 (revealHandles)
- scenario: Use a 106px horizontal neighbor strip with `overshoot: 'hide'`, visible widths of 100px and 6px, and a hidden trailing pane. The live seam covers x=98–102 and the backward-opening reveal covers x=102–106. The default 4px backward reveal hit padding extends to x=98, and the React layer paints the reveal after the seam without clipping its hit padding against the seam. A pointer press on the visible seam at x=100 starts the reveal gesture instead of resizing.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: reveal packing reserves visual seam rectangles only
- confidence: sure

## Step rounding opens panes assigned a zero default extent
- where: src/layout/strip/step.ts:67 (stepped)
- scenario: Use `fill: false, defaultItemSize: 0, step: 10` in a 200px strip with a 104px fixed pane followed by a hintless pane. The unstepped sizes are 104px and 0px. The fixed pane rounds to 100px and the hintless pane receives the 4px remainder, although the configured zero default promises it only its minimum, which is zero.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: function
- cause: remainder eligibility protects stored zeroes only
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 4 findings, files read: 8 -->
