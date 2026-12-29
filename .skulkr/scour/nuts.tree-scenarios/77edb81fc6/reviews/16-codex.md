## Removing a Golden Layout pane leaves its former minimum on the surviving split
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:148 (fromGoldenLayout)
- scenario: Import a row containing a nested row with three stacks, one with `minSize: '400px'`. Close that stack's last tab. The nested row still has two children, so it stays mounted. Its imported hint still includes the removed 400px minimum, even though strip limits derive a floor from the current children. The neighboring pane loses space to a floor that should have gone away.
- evidence: read
- severity: medium
- size: function
- cause: saved aggregate child minima as intrinsic hints
- confidence: sure

## Golden Layout stacks created by dropping a tab lose the header portion of their minimum
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:167 (fromGoldenLayout)
- scenario: Import a vertical split with `minItemHeight: 60` and `headerHeight: 24`, then split-drop a tab into a new stack. The wrapper inherits the tab's 60px minimum. A vertical seam can then shrink the stack to 60px, leaving 36px for the tab body. Imported stacks reserve 84px for the same body and header.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts, src/dnd/structuralDrop.ts
- size: function
- cause: wrapper minimum omits the tab band
- confidence: sure

## Headless tree layout ignores the supplied strategy when projecting a nested pane's limits
- where: src/nuts/tree-scenarios/layout-tree.ts:72 (layoutTree)
- scenario: Pass a strategy map containing a custom row strategy whose `limits` requires a 400px width, and put it beside a panel in a 600px strip in a fresh store. The root projects the nested row using the store's strategy lookup, which has no entry for that custom ID, and can give it only 300px. The visit then uses the supplied custom strategy to lay it out at that undersized width. The same strategy should supply the limit and perform the layout.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: strategy map omitted from item projection
- confidence: sure

## i3's documented missing-share default changes with sibling order
- where: src/nuts/tree-scenarios/presets/i3.ts:29 (percents)
- scenario: Import a split with one pane at `percent: 0.5` and two panes omitting `percent`. The declared default is the mean of siblings that state a share, so all three should have equal widths. The first omitted share gets 0.5 and the second gets 1 before normalization, yielding widths of 25%, 25%, and 50%. Swapping the two unspecified panes swaps which one gets half the split.
- evidence: read
- severity: medium
- size: line
- cause: inferred values added to the numerator only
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
