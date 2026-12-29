## Golden Layout drops a component's minimum size when the component is already in a stack
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:95 (fromGoldenLayout)
- scenario: Import a row containing an editor with `minSize: '200px'` beside a terminal. The editor's generated stack has a 200px floor. Put the same editor in an explicit one-tab stack in the same row and the floor falls to the default 10px, even though the component still accepts and declares the same minimum. The explicit stack should preserve the editor's minimum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the item passed to the split-slot builder contributes its minimum
- confidence: sure

## Moving an imported i3 pane carries the pre-normalization weight as its saved fraction
- where: src/nuts/tree-scenarios/presets/i3.ts:76 (fromI3Layout)
- scenario: Import two horizontal groups. The first has A at 0.5 and B and C omitted, as in the running-total regression case. The second has D and E each at 0.5. The first group correctly renders C at half its width, but moving C to the second group gives it half that group's width and D and E a quarter each. Carrying the effective saved fraction would give all three equal widths. The initial running-total calculation remains correct.
- evidence: read
- severity: medium
- fix: src/exotic-trees.test.ts
- size: function
- cause: completion weights are stored before normalization and later reused across groups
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

<!-- done: 2 findings, files read: 9 -->
