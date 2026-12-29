## A Golden Layout split slot loses its explicit minimum when it collapses
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:184 (fromGoldenLayout)
- scenario: Import a row containing a column with minSize '300px' and two ordinary tabs in separate stacks, alongside another row child. Close one of the column's tabs. Auto-prune removes its stack and auto-unsplit promotes the other stack into the same row slot. The slot keeps its share but loses its 300px floor, so it can shrink below 300px. A floor declared on the split slot should survive replacement of its occupant.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/drop-departure.ts
- size: design
- cause: slot minimum stored as a hint on the disposable container
- confidence: sure

## Golden Layout import silently drops saved popout windows
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:190 (fromGoldenLayout)
- scenario: Pass a v2 layout config variable with a row root and a nonempty openPopouts array from a session with an editor popped out. The variable is structurally assignable to GoldenConfig. Import succeeds with only the main window's tree. The importer should preserve the popout content or reject the unsupported save explicitly.
- evidence: read
- severity: medium
- size: function
- cause: top-level popouts omitted from config translation
- confidence: sure

## Golden Layout import restores maximized stacks at their ordinary split sizes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:138 (fromGoldenLayout)
- scenario: Import a saved Golden Layout v2 row with two stacks, one of which the user maximized before saving. A config variable with the saved stack's maximised flag satisfies GoldenConfig structurally. Both stacks appear at their split sizes after import. The saved maximized stack should be shown alone until restored.
- evidence: read
- severity: medium
- size: function
- cause: saved maximized state omitted from stack translation
- confidence: likely

## Dockview import makes hidden groups visible
- where: src/nuts/tree-scenarios/presets/dockview.ts:90 (fromDockview)
- scenario: Import an api.toJSON() save with an editor group and a hidden tool group whose serialized grid leaf has visible: false. The serialized object can be passed as a variable to DockviewLayout. The importer emits a visible stack for the tool group and allocates it part of the split. The group and its views should stay hidden on restore, leaving the visible editor the full extent.
- evidence: read
- severity: medium
- size: function
- cause: serialized grid visibility omitted from translation
- confidence: likely

## Golden Layout overallocates flex panes when the percentages add to exactly 100%
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import a 600px row with sizes '100%' and '1fr'. The importer grants the flex pane another 100 percentage points and the two panes each get 300px. Golden Layout budgets another 50 percentage points for flex when the percentage panes exhaust the viewport, which yields widths of 400px and 200px.
- evidence: read
- severity: medium
- size: line
- cause: separate fallback for an exact percentage total
- confidence: likely

## Golden Layout import moves bottom and side tab bars to the top
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:101 (fromGoldenLayout)
- scenario: Pass a v2 config variable with a stack header configured as { show: 'left' } for a vertical tool-tab strip. The extra saved field is structurally assignable. The importer puts the header at the top and adds the header thickness to the height floor. The tab band should reserve width on the left.
- evidence: read
- severity: medium
- size: function
- cause: stack header configuration reduced to thickness
- confidence: likely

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

<!-- done: 6 findings, files read: 9 -->
