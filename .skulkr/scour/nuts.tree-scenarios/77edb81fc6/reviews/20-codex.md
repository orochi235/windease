## Reordering Golden Layout siblings can nearly erase the flex pane
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import a row with panes sized 10%, 20%, 70%, and 1fr. The percentage shares sum to exactly 1 in that order, so the flex pane gets half the row. Put the 70% pane before the 20% pane and the same declared percentages sum to 0.9999999999999999. Now the flex pane gets only its minimum width. Reordering these siblings should preserve the width assigned to each.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: exact equality at the full percentage budget
- confidence: sure

## The Golden Layout v1 fixture is labeled as a native save
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:290 (GOLDEN_V1_CONFIG)
- scenario: Use the exported fixture as a template for a Golden Layout 1.5 save, as its comment and preset source suggest. The example has the v2 top-level root field and only borrows the v1 width and height fields. An actual 1.5 save has top-level content. The fixture should identify itself as an adapted v2 config demonstrating legacy numeric sizes.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fixture description conflates wrapper format with size syntax
- confidence: sure

## i3 tab groups forget the previously selected window when the current one closes
- where: src/nuts/tree-scenarios/presets/i3.ts:108 (fromI3Layout)
- scenario: In the imported three-window IRC stack, select weechat, select neomutt, then close neomutt. With no fallback configured, the stored activeId points to the closed tab and the layout shows irssi, the first sibling. i3 restores the most recently focused surviving sibling, weechat.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: no recent-tab fallback on imported i3 stacks
- confidence: likely

## The headless tree registry accepts a stateful layout that cannot seed itself
- where: src/nuts/tree-scenarios/layout-tree.ts:61 (layoutTree)
- scenario: Pass a custom strategy with a layout method taking Parameters<LayoutStrategy<{ columns: number[] }>['layout']>[0] and reading state.columns, with no initialState hook. TypeScript's method bivariance and the registry's unknown state allow the entry. On a fresh preset without saved state, strategyStateFor hands it undefined and the first layout throws. The tree registry should enforce the same seed requirement as the shared StrategyRegistryEntry type.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: registry erases the required state seed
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
