## layoutTree ignores custom child size limits from its strategy registry
- where: src/nuts/tree-scenarios/layout-tree.ts:72 (layoutTree)
- scenario: In a fresh headless store, give a 600px strip two equally shared child containers, one with a custom strategy whose limits require 450px of width. Pass the registry including that strategy to layoutTree. Its layout runs, but the strip gives the child 300px because item projection resolves limits through a different registry. A mounted host with the supplied registry reserves the 450px floor.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: strategy registry omitted from item projection
- confidence: sure

## i3 import gives successive windows with omitted percentages different widths
- where: src/nuts/tree-scenarios/presets/i3.ts:29 (percents)
- scenario: A horizontal split has three otherwise identical terminals, the first with percent 0.5 and the next two with percent omitted. The public I3Node contract gives both missing children the mean of the siblings that state a percent. The importer emits 0.5, 0.5 and 1, so the last terminal gets twice the second terminal's width. Both omitted shares should be equal under the declared contract.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inferred percentages included in the sum but excluded from the divisor
- confidence: sure

## Golden Layout's nested split retains minimum space for closed panes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:155 (fromGoldenLayout)
- scenario: In a 600px root row, give a nested row a 25% share and three stacks with width floors of 200, 40 and 40px. Close the only tab in the 200px stack. Auto-prune removes that stack and the two surviving stacks keep the nested row alive. The row still takes at least 280px because the import saved the original sum as its own floor. The surviving contents need only 80px, so the row should return to its 150px share.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: derived child floors frozen into intrinsic hints
- confidence: sure

## Golden Layout import loses per-component minima inside explicit stacks
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:78 (fromGoldenLayout)
- scenario: Import a row with an explicit stack containing a component that declares minSize '240px'. With a sibling and 400px of total width, the stack can be laid out at 200px because leaf only copies the default minItemWidth. The same component directly under the row gets its 240px minimum when the importer wraps it. The declared minimum should survive an explicit stack too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item minSize read only on split slots
- confidence: sure

## Golden Layout v1 fixture bypasses the saved format the converter claims to import
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:27 (GoldenConfig)
- scenario: Pass a Golden Layout 1.x saved config with a top-level content array and componentName on its leaf records. The required root field makes the saved object fail the converter's type contract. Even adapting the legacy row to root leaves componentName unread, so an untitled component loses its name and type metadata. The v1 fixture uses v2 root and componentType fields, so its successful import only exercises legacy width and height.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: v1 size keys supported inside a v2-only schema
- confidence: sure

## Emacs frame carries a saved fill flag that overrides its calculated main width
- where: src/nuts/tree-scenarios/presets/emacs.ts:98 (emacsFrame)
- scenario: Import left and right side windows each at 0.4 and a main pane saved with placement.fill true. The builder calculates a 0.2 main share, but it leaves the fill flag in the placement. The strip then ignores the main share and treats the pane as a fill pane, so a seam cannot write a new main width as it can for the same frame imported without the saved flag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited main-axis fill flag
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
