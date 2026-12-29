## An omitted Dockview child gets a large share even when its siblings account for the entire saved extent
- where: src/nuts/tree-scenarios/presets/dockview.ts:40 (childShares)
- scenario: Import a 1000px horizontal branch with a 1000px editor group and a second group whose size is omitted. The documented remainder for the second group is 0px, but the fallback gives it the 1000px mean and normalization cuts the editor to 500px.
- evidence: read
- severity: medium
- size: function
- cause: zero remainder treated as missing extent
- confidence: sure

## A title-only i3 match loses its saved window title
- where: src/nuts/tree-scenarios/presets/i3.ts:82 (fromI3Layout)
- scenario: Load an append_layout placeholder with no name and a swallow rule such as { title: '^Project notes$' }. The rule identifies the window by a human-readable title, but the imported tab is labeled with its structural path, such as 0.1. A title-only match should supply the label when the saved node has no name or class.
- evidence: read
- severity: low
- size: line
- cause: title field skipped in label fallback
- confidence: sure

## Golden Layout imports discard splitter widths
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:175 (fromGoldenLayout)
- scenario: Pass a v2 config variable for a 600px row with two 50% panes and dimensions.borderWidth set to 20. The extra dimensions key is structurally compatible with the signature when the object also sets headerHeight. The imported strip gives both panes 300px and leaves no visual space between them. The saved layout has a 20px splitter and two 290px panes.
- evidence: read
- severity: medium
- size: function
- cause: splitter width never mapped to the strip gap
- confidence: sure

## Golden Layout imports silently omit saved popout panels
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:191 (fromGoldenLayout)
- scenario: Import a v2 saved layout with an editor under root and a terminal in openPopouts. The save is structurally compatible with GoldenConfig when passed as a variable. The importer walks root and returns a successful preset containing only the editor. It should either preserve the terminal or explicitly reject the unsupported popout save, as the Dockview importer does.
- evidence: read
- severity: medium
- size: function
- cause: importer only inspects the main root
- confidence: sure

## Golden Layout restores a header on a stack saved with its header hidden
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:98 (fromGoldenLayout)
- scenario: Import a v2 layout whose stack declares header.show as false. A config variable carrying the header property satisfies the current structural type. The stack still gets the global headerSize and the extra header height in its minimum, reducing the space given to its active pane and overstating its vertical floor.
- evidence: read
- severity: medium
- size: function
- cause: one global stack header applied to every item
- confidence: sure

## Golden Layout's flex allocation changes when whole percentages round during conversion
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import sibling sizes of 57%, 29%, 14%, and 1fr. The stated percentages cover exactly 100 percentage points, so the flex slot should get the same total weight as the three percentage slots combined. Adding the divided fractions gives 0.9999999999999999 and bypasses the full-budget case. The flex slot gets only the rounding remainder and renders at its minimum instead of about half the row.
- evidence: read
- severity: medium
- size: function
- cause: exact budget comparison after converting each percentage to a fraction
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
