## layoutTree ignores limits from strategies supplied only through its registry argument
- where: src/nuts/tree-scenarios/layout-tree.ts:72 (layoutTree)
- scenario: Supply a parent strip and a custom child-container strategy whose limits require 400 px of width in a 600 px row with one other pane. The custom strategy runs for the child, but the parent's layoutRow resolves child limits from the store and hosts without the supplied registry, so the strip can allot 300 px to that child. A host using that registry gives it at least 400 px.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: registry omitted from layout item projection
- confidence: sure

## Golden Layout split minima survive removal of the panes that required them
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:180 (fromGoldenLayout)
- scenario: Import a row with three 200 px minimum children inside an outer row, then close one of those three children. The nested row survives, and the live strip limit falls from 600 px to 400 px, but its imported hints.minSize still imposes 600 px. At a smaller viewport or when dragging a seam, the remaining children reserve room for the closed pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aggregate child minima stored as intrinsic hints
- confidence: sure

## layoutTree passes non-record container configs through as strategy options
- where: src/nuts/tree-scenarios/layout-tree.ts:73 (layoutTree)
- scenario: Lay out a custom container configured with the array `[100, 150, 200]`, as in src/store.test.ts. A strategy that selects its fixed-width mode when `Object.keys(options)` is nonempty takes that mode in layoutTree, while ContainerHost substitutes its empty options record and takes the default mode. The type assertion leaves the array intact.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bypassed strategyOptions normalization
- confidence: sure

## Golden Layout gives flex panes twice their provisional allocation in overcommitted rows
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:47 (goldenShares)
- scenario: Import a Golden Layout v2 row with two 60% panes and one 1fr pane. Golden Layout allocates 50% to the flex pool before adjusting the widths to fit the row. The import allocates 100% to that pool before the strip normalizes the sizes, giving the flex pane about 45% of the row and shrinking both percentage panes more than the source layout does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrong fallback fraction for overcommitted percentages
- confidence: likely

## Dockview import discards the saved panel component key
- where: src/nuts/tree-scenarios/presets/dockview.ts:93 (fromDockview)
- scenario: Import the bundled Dockview save and render the result with chrome that chooses an editor or terminal body from the saved component key. The importer receives `contentComponent: 'editor'` and `contentComponent: 'terminal'`, but both nodes become generic panels with only titles. A caller rendering the preset has to retain the original panel table separately to recover the component keys.
- evidence: read
- severity: low
- fix:
- size: line
- cause: panel metadata projection retains only the title
- confidence: sure

## Emacs side windows silently ignore conflicting fractions on later slots
- where: src/nuts/tree-scenarios/presets/emacs.ts:63 (emacsFrame)
- scenario: Pass two left-side buffers with fractions of 0.2 and 0.35, in slots -1 and 0 respectively. The input type lets each buffer specify window width, but the translator always applies the first fraction in slot order to the whole column. The caller receives a 20%-wide column and no indication that the second width request is unsupported. One fraction per side would express the supported geometry directly.
- evidence: read
- severity: low
- fix:
- size: design
- cause: per-window option for a shared side extent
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

<!-- done: 6 findings, files read: 9 -->
