## Golden Layout gives a flex pane different widths when its percentage siblings are reordered
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import a row with 58%, 29%, 13%, and 1fr children. Summing the fractions in that order gives 0.9999999999999999, so the flex child gets a near-zero share and is held to its minimum. Swapping the 29% and 13% children makes the sum exactly 1 and gives the flex child half the row after normalization. Both orders have the same percentage budget and should allocate the same width to the flex child.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: exact floating-point comparison at a discontinuous allocation boundary
- confidence: sure

## A tab dropped on a Dockview group's main-axis edge fails to create a new group
- where: src/nuts/tree-scenarios/presets/dockview.ts:128 (fromDockview)
- scenario: Import a single group in a horizontal grid with Editor active. Drag the inactive Terminal tab to the middle of the group's right edge. The generated strip requests cross-axis splits, so its right-edge intent is an insert. The stack can hand the drop off only for a split intent, leaving Terminal in the original group where Dockview would create a second, side-by-side group. Dropping on the bottom edge can create a separate group.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/dropIntent.ts
- size: design
- cause: preset models four-sided docking with cross-axis split intents
- confidence: sure

## Golden Layout import restores bottom tab bars at the top
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:98 (fromGoldenLayout)
- scenario: Pass a typed Golden Layout v2 config with a two-component root stack and top-level `header: { show: 'bottom' }`. A config value with that extra field is structurally assignable to `GoldenConfig`. The importer sets only the header thickness, so the stack strategy defaults to the top, puts the body below the band, and discards the saved placement of the bar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: header placement is absent from the translated stack configuration
- confidence: sure

## Golden Layout import drops an explicitly configured divider width
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:175 (fromGoldenLayout)
- scenario: Import a typed Golden Layout v2 config with `dimensions: { headerHeight: 24, borderWidth: 12 }` and an equal two-pane row. It typechecks when passed as a config value. The generated strip has no gap, so the panes meet and each occupies half the viewport. The saved divider should occupy 12 pixels between them, leaving each pane half the remaining width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: divider width is absent from the generated strip configuration
- confidence: sure

## Files read

src/nuts/tree-scenarios/index.ts
src/nuts/tree-scenarios/layout-tree.ts
src/nuts/tree-scenarios/presets/dockview.ts
src/nuts/tree-scenarios/presets/emacs.ts
src/nuts/tree-scenarios/presets/golden-layout.ts
src/nuts/tree-scenarios/presets/i3.ts
src/nuts/tree-scenarios/presets/ids.ts
src/nuts/tree-scenarios/presets/index.ts
src/nuts/tree-scenarios/presets/trading-desk.ts

<!-- done: 4 findings, files read: 9 -->
