## Golden Layout accepts a stack's active tab index on a split and drops it
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:16 (GoldenItemFields)
- scenario: Set `activeItemIndex: 1` on a row with two components, expecting the second tab to be selected. The config type accepts the field, but the row branch never reads it and each component becomes its own stack. The type should reject the stack-only option on splits and components.
- evidence: read
- severity: low
- size: design
- cause: stack-only option in shared item fields
- confidence: sure

## Golden Layout collapses a flex pane when percentages nominally total 100%
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import a row sized `30%`, `60%`, `10%`, and `1fr`. Adding the converted fractions in that order gives 0.9999999999999999, so the flex pane gets effectively zero and is rescued only by its minimum. A 100% total that sums to exactly 1 takes the explicit full-flex-budget branch and gives that pane half the row before applying minima.
- evidence: read
- severity: medium
- size: line
- cause: exact boundary comparison after converting percentages to fractions
- confidence: sure

## Closing a tab can erase a Golden Layout split slot's explicit minimum
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:109 (fromGoldenLayout)
- scenario: Import a row with a 25%-wide nested column whose `minSize` is `240px` and whose two children are one-tab stacks. Close the last tab of one stack. The column auto-unsplits and the surviving stack takes its outer width share. Since `captureSlot` preserves the existing survivor's own hints, the 240px constraint stored on the discarded column vanishes and the same outer slot can shrink to 150px in a 600px row. The imported minimum was for that outer slot.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: design
- cause: parent-relative imported minima are stored as node-intrinsic hints
- confidence: sure

## i3 import strips literal dollar signs from class-derived window names
- where: src/nuts/tree-scenarios/presets/i3.ts:82 (fromI3Layout)
- scenario: Import an unnamed saved leaf whose swallow rule matches the literal window class `Tool$Preview` using the regex `^Tool\$Preview$`. The fallback label becomes `ToolPreview` because the importer deletes every dollar sign and backslash. The escaped dollar sign belongs to the class name and should survive in the label.
- evidence: read
- severity: low
- size: function
- cause: global deletion of regex syntax also deletes escaped literals
- confidence: sure

## Emacs import throws when the saved main pane has a null share
- where: src/nuts/tree-scenarios/presets/emacs.ts:114 (emacsFrame)
- scenario: Clear an optional share in a JSON-backed pane using `store.patchPlacement(id, { share: null })` and use its saved placement on `main`. The store retains null and the strip's share reader treats it as absent, but emacsFrame takes the object branch and reads `.h` on null before building the frame. The main pane should fill the middle with the cleared share ignored.
- evidence: read
- severity: low
- size: line
- cause: object check admits null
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

<!-- done: 5 findings, files read: 9 -->
