## Reordering Golden Layout siblings can change a flex pane from half the row to its minimum
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import a row with sizes 60%, 30%, 10%, and 1fr, then import the same row with the 10% pane first. The first percentage sum is 0.9999999999999999 after conversion to fractions, while the reordered sum is exactly 1. One import gives the flex pane effectively zero weight and the other gives it a weight of 1, so the flex pane takes about half the row. Reordering slots should preserve their widths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exact threshold on summed fractional percentages
- confidence: sure

## Golden Layout import discards the saved splitter width
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:173 (fromGoldenLayout)
- scenario: Pass a saved v2 config variable with a two-panel 50/50 row and dimensions.borderWidth set to 10 at a 600px viewport. The config is structurally assignable to GoldenConfig. Both panels receive 300px and touch because the imported strip has no gap. The saved split gives each panel 295px and reserves 10px between them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: splitter dimension omitted from strip configuration
- confidence: sure

## Golden Layout import silently omits components in open popouts
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:191 (fromGoldenLayout)
- scenario: Save a v2 layout after popping a panel into its own window. A typed saved-config variable with root and openPopouts is structurally assignable to GoldenConfig. The importer walks only root and returns a successful preset with the popped-out panel missing. It should either preserve the panel or reject the unsupported save so the caller can recover it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unsupported popouts ignored
- confidence: sure

## Golden Layout import gives headerless stacks a top tab band
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:98 (fromGoldenLayout)
- scenario: Pass a v2 config variable for a single-component layout with header.show set to false. The variable typechecks against GoldenConfig. The generated stack always reserves a 20px top strip by default and adds it to the vertical minimum. The component body should fill the stack and contribute no header height to its floor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stack header visibility omitted
- confidence: sure

## Dockview treats an explicitly zero-sized slot like an omitted size
- where: src/nuts/tree-scenarios/presets/dockview.ts:33 (childShares)
- scenario: Import a 600px-wide saved grid with two groups, one at size 0 and the other at size 600. The zero counts as missing, so the fallback assigns it the mean known size, 600. The two groups are restored at 300px each. A slot with an explicit zero extent should stay collapsed while the other group takes the row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: positive-only filter conflates zero and missing size
- confidence: sure

## i3 title-only swallow records import with numeric path labels
- where: src/nuts/tree-scenarios/presets/i3.ts:82 (fromI3Layout)
- scenario: Import an unnamed saved window with swallows: [{ title: '^Build log$' }]. The importer recognizes it as a window but gives it the title "0.0" because it only consults name and the first matcher’s class. The saved title is available to label the pane and give it a meaningful accessible name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: title fallback only reads the class matcher
- confidence: sure

## Golden Layout accepts stack selection and component keys on split items
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:13 (GoldenItemFields)
- scenario: A caller constructing a typed GoldenItem can put activeItemIndex: 1 on a row and componentType: 'editor' on a stack. Both values typecheck and are ignored. The input types should expose activeItemIndex on stacks and componentType on components, so callers get an error when they put either on a node that cannot use it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: variant-specific options in shared item fields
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

<!-- done: 7 findings, files read: 9 -->
