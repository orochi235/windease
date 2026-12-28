## Tree layout ignores caller-supplied strategies when deriving child size limits
- where: src/nuts/tree-scenarios/layout-tree.ts:72 (layoutTree)
- scenario: Lay out an unhosted strip containing a nested container whose custom strategy reports a 400 px minimum width through `limits`. Pass that strategy in the fourth argument. The strip can give the child only half of a 600 px viewport because `layoutRow` resolves the child strategy through the store or builtin lookup, independently of the supplied strategies. The child then runs the supplied strategy at 300 px, even though layout with that strategy registered would reserve 400 px.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: separate strategy lookups for projection and layout
- confidence: sure

## Emacs drops a saved height-only content-sizing hint
- where: src/nuts/tree-scenarios/presets/emacs.ts:106 (emacsFrame)
- scenario: Give the frame an unturned main pane with `hints.sizing: { h: 'content' }`. Its height hint cannot claim width in the initial horizontal strip. After the caller moves the pane into a vertical strip, it should still size to measured content height because sizing hints are node-intrinsic. The importer removed the height hint while clearing saved width preferences, so the destination uses its default sizing.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: dropping both axes of an axis-specific hint
- confidence: sure

## Golden Layout nested splits retain the minimum widths of closed panes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:155 (fromGoldenLayout)
- scenario: Import a row with two equally weighted children, one of which is a nested row holding three single-tab stacks with 150 px minima. At a 650 px viewport the nested row requires 450 px, leaving 200 px for its sibling. Close one of the three tabs. Its stack prunes, but the nested row still has two children and survives. Its live minimum is now 300 px, so both outer slots can use 325 px. The saved aggregate hint still holds the nested row at 450 px and prevents that reflow.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: derived child minimum persisted as an intrinsic floor
- confidence: sure

## Golden Layout overallocates fractional panes when percentages exceed the row
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:47 (goldenShares)
- scenario: Import a row sized `60%`, `60%`, and `1fr` after adding a pane to an already allocated layout. Golden Layout gives fractional panes a total weight of 50 percentage points before normalizing the combined weights. The importer gives them 100 points, so the fractional pane takes about 45% of the row instead of about 29%.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: wrong fallback fraction for oversubscribed percentages
- confidence: likely

## i3 assigns different shares to siblings documented to get the same default
- where: src/nuts/tree-scenarios/presets/i3.ts:37 (percents)
- scenario: Import a horizontal split containing one terminal with `percent: 0.5` and two siblings with no percent. The public percent field says both omissions get the mean of siblings that state one. The first omission gets 0.5 and the second gets 1, because the running sum includes the first default and the divisor still counts only explicitly sized siblings. After normalization the row is split 25/25/50 instead of the documented equal thirds.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: running numerator with a fixed explicit-sibling count
- confidence: sure

## Golden Layout turns an explicit zero size into an equal flex weight
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:36 (goldenShares)
- scenario: Import a row with a minimized tool stack saved at `size: '0%'` and an editor at `size: '1fr'`. The tool stack should stay at its configured minimum and the editor should fill the remaining width. The importer treats the zero percentage as a missing size and assigns both stacks `1fr`, giving the tool stack half the row.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: conflating zero size with missing size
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
