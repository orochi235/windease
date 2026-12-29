## layoutTree ignores supplied strategies when deriving child size limits
- where: src/nuts/tree-scenarios/layout-tree.ts:72 (layoutTree)
- scenario: Pass a strategy map containing strip and a custom strategy whose limits report a 300px minimum width. Put a container using that custom strategy beside a regular pane in a 400px strip. With an otherwise unconfigured store, the strip divides the width into two 200px slots because layoutRow cannot resolve the custom limits. The child is then laid out at 200px using the supplied strategy. A renderer registered with the same strategies reserves the 300px minimum.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: strategy lookup and item projection use different registries
- confidence: sure

## Multiple unspecified i3 percents violate the documented mean
- where: src/nuts/tree-scenarios/presets/i3.ts:13 (I3Node)
- scenario: Import a row with one pane specifying 0.5 and two panes omitting percent. The documented mean of the siblings that state a percent gives both unspecified panes 0.5, but the translator assigns 0.5 and 1 in order, yielding widths of 25%, 25%, and 50%. Swapping the unspecified panes swaps their widths. The implementation explicitly intends to emulate i3's running calculation, so the public field documentation needs to describe it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation describes a fixed mean
- confidence: sure

## Closing the last window in an imported i3 group leaves a blank tile
- where: src/nuts/tree-scenarios/presets/i3.ts:93 (fromI3Layout)
- scenario: Close Slack and then Spotify in the shipped i3 workspace. The right-hand tab group remains visible and keeps its 25% share with no tabs. Closing the last client in an i3 group removes that group and makes its space available to its siblings. Imported nested split containers likewise survive when emptied.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested containers omit autoPrune
- confidence: sure

## Golden Layout split floors retain the minima of removed children
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:155 (fromGoldenLayout)
- scenario: Import a row containing a nested row with three stacks, each with a 100px minimum width. Close one stack's sole tab. The nested row still exists with two stacks and advertises a 300px minimum to its parent instead of 200px, so the neighboring pane cannot take the released space when the window shrinks or the seam is moved. The live strip limit cannot lower the stale explicit hint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dynamic descendant limits baked into static hints
- confidence: sure

## An explicit zero Golden Layout percentage becomes a flex pane
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:36 (goldenShares)
- scenario: Import a row with a compacted pane saved at `0%` beside one at `100%`. The zero falls through to the default `1fr`. Since the stated percentages already consume the row, the fallback then allocates that flex pane a weight of 1, giving both panes half the row. The compacted pane should consume only its minimum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit zero conflated with omitted size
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

<!-- done: 5 findings, files read: 9 -->
