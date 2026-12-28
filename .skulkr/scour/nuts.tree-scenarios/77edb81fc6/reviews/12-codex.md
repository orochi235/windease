## layoutTree ignores its supplied strategies when deriving child limits
- where: src/nuts/tree-scenarios/layout-tree.ts:72 (layoutTree)
- scenario: Lay out a fresh store with a root strip and a child container using a custom strategy supplied only in the fourth argument to layoutTree. Give the custom strategy a 300 px minimum width and put an equally weighted sibling beside it in a 500 px viewport. The root allocates 250 px to the child and then runs the child strategy at that width. The same registry on a mounted tree lets the parent see the 300 px floor.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: pass strategy and child limit lookup use different registries
- confidence: sure

## Golden Layout split floors keep counting removed panes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:180 (fromGoldenLayout)
- scenario: Put a nested row with three 200 px minimum panes beside a sibling. Close one of the nested row's panes. The row still has two children, so autoUnsplit keeps it, but its explicit 600 px width floor overrides the live 400 px derived floor. At an 800 px viewport with equal shares the sibling still gets only 200 px instead of 400 px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: imported child minima are baked into persistent container hints
- confidence: sure

## Golden Layout gives zero-sized split items a flex share
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:36 (goldenShares)
- scenario: Import a row with sizes `0%` and `100%` in a 600 px viewport. The zero percentage falls through to the implicit `1fr` case and both panes receive half the width. The first pane asked for zero percent and should take only its minimum width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero percentage is conflated with an omitted size
- confidence: sure

## Golden Layout ignores v2 default minimum size settings
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:74 (fromGoldenLayout)
- scenario: Pass a saved v2 config in a variable whose dimensions include `headerHeight: 20` and `defaultMinItemWidth: '200px'`. The shared headerHeight makes the variable assignable to GoldenConfig. A two-pane row can then shrink either pane below 200 px because the importer reads only the legacy numeric minItemWidth and falls back to 10 px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dimensions parser only reads legacy minimum keys
- confidence: sure

## Golden Layout assigns twice the flex budget to oversubscribed rows
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:47 (goldenShares)
- scenario: Import a row with sizes `60%`, `60%`, and `1fr`. Golden Layout budgets an additional 50 percentage points to the fractional items before normalizing, so the third pane gets 50/170 of the viewport. The importer budgets 100 points and gives that pane 100/220 instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: oversubscription uses the wrong remainder
- confidence: likely

## A pair of Emacs side windows can consume the entire editor width
- where: src/nuts/tree-scenarios/presets/emacs.ts:94 (emacsFrame)
- scenario: Set one left and one right side window to a half-frame fraction and use an ordinary unhinted editor as main. On a 1000 px frame the side windows take 500 px each, and the editor gets an extent on the order of 10⁻¹³ px. The frame should reserve usable room for its main window or reject the incompatible side requests.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: epsilon share substitutes for a viable main window budget
- confidence: sure

## i3 percent documentation understates the second omitted share
- where: src/nuts/tree-scenarios/presets/i3.ts:13 (I3Node.percent)
- scenario: Import a split with one explicit share of 0.5 and two siblings with omitted shares. A caller following the field documentation expects each omission to take the mean of the stated shares, producing three equal widths. The first omission gets 0.5, then the running total grows while the divisor stays one, so the second gets 1 and ends up twice as wide. The field documentation should describe the cumulative rule the importer uses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: field documentation omits cumulative allocation
- confidence: sure

## Emacs drops the main pane's intrinsic dimensions when clearing its saved width
- where: src/nuts/tree-scenarios/presets/emacs.ts:106 (emacsFrame)
- scenario: Put a main panel with `hints: { turn: 90, preferredSize: { w: 320, h: 180 } }` beside a left side window. The panel still has its turn, but loses the box the strip uses to draw it. The strip rotates a box sized from the entire main slot, so the panel loses its declared dimensions and aspect even though only its reservation in the new parent needed to change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: node-intrinsic size hints are deleted to override parent-relative sizing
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
<!-- done: 8 findings, files read: 9 -->
