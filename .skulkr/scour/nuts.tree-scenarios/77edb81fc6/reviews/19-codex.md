## The Golden Layout legacy example is labeled as a native v1 save
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:290 (GOLDEN_V1_CONFIG)
- scenario: A reader follows the exported example to restore a Golden Layout 1.5 save. The example is described as saved by v1 and the preset source calls it a 1.5 config, but the example uses the required v2 root wrapper. An actual v1 save puts the layout in top-level content, so it cannot be passed to the typed importer as the example suggests. The example should identify the wrapper as an adaptation and the numeric sizing fields as the legacy part.
- evidence: read
- severity: low
- fix:
- size: line
- cause: adapted fixture described as native output
- confidence: sure

## The i3 share comment describes zero as a stated share
- where: src/nuts/tree-scenarios/presets/i3.ts:13 (I3Node.percent)
- scenario: A caller gives three siblings percentages 0.5, 0, and omitted. Zero is in the documented 0–1 range and the comment refers to the number of stated shares, but statedPercent treats the explicit zero as omitted. The importer emits weights 0.5, 0.5, and 1, so the zero pane receives a quarter of the split. Document zero as i3's sentinel for an unset share.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric range omits zero's sentinel meaning
- confidence: sure

## Golden Layout grants flex panes half the split when percentages already use 100%
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import a row with two 50% panels and a 1fr tools panel. The exact-total branch gives the flex panel weight 1 and the two percentage panels weight 0.5 each. The strip therefore assigns about half the width to tools, even though the stated percentages exhaust the available space and the flex panel should get only its minimum.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: full percent budget treated as a full flex remainder
- confidence: likely

## Golden Layout keeps an item's minimum on the old split axis after promotion
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:112 (fromGoldenLayout)
- scenario: An outer row has a nested column containing Editor and Tools, and a Preview stack beside the column. Tools has minSize '180px'. Close Editor and the importer-configured autoUnsplit promotes Tools into the outer row. The move transfers the slot placement, but Tools still has the 180px floor on height from the old column. It can now be laid out narrower than 180px, although the item's axis-relative minimum should apply to its slot in the row.
- evidence: read
- severity: medium
- fix: src/split/apply.ts, src/store/replace-slot.ts
- size: design
- cause: axis-relative minima encoded as permanent node hints
- confidence: sure

## Golden Layout restores bottom or disabled tab headers as top headers
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:99 (fromGoldenLayout)
- scenario: Pass a v2 config held in a variable with a stack's header.show set to 'bottom' or false. The value typechecks structurally as GoldenConfig, but the importer always emits a stack with the same positive headerSize and no side. The body loses space at the top even when the saved header was at the bottom or hidden.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stack header options omitted from the translation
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
