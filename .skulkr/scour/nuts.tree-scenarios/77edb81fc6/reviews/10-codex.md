## Golden Layout ignores the minimum of a component inside an explicit stack
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:124 (fromGoldenLayout)
- scenario: In a row, put a component with minSize '400px' in a stack alongside another stack. The first slot can shrink below 400px. The same component directly under the row gets its minimum applied when the translator wraps it in a stack.
- evidence: read
- severity: medium
- size: function
- cause: the explicit stack path never reads its components' minima
- confidence: sure

## An emptied Golden Layout singleton split remains on screen
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:165 (fromGoldenLayout)
- scenario: Import a root row with a file stack and a column containing just one terminal stack. Close the terminal tab. Its stack prunes, but the column goes from one child to zero and still takes its saved share next to the file stack. The empty column should release its slot.
- evidence: read
- severity: medium
- size: line
- cause: nested splits request autoUnsplit but omit autoPrune
- confidence: sure

## Turned containers report descendants at unrotated coordinates
- where: src/nuts/tree-scenarios/layout-tree.ts:79 (layoutTree)
- scenario: Put a two-pane horizontal strip inside a strip slot with hints.turn set to 90. The renderer rotates the inner strip and its panes together, so the inner panes appear one above the other. layoutTree reports them side by side in its root-coordinate rects.
- evidence: read
- severity: medium
- size: function
- cause: recursion carries a translated box but drops the ancestor rotation
- confidence: sure

## A main window's fixed width overrides the Emacs side fractions
- where: src/nuts/tree-scenarios/presets/emacs.ts:88 (emacsFrame)
- scenario: Build a 1000px frame with a left buffer at fraction 0.2 and a main pane carrying placement.size.w of 600 from its previous split. The left strip gets all 400px left after the fixed width. Its declared frame fraction calls for 200px, with the main pane filling the remaining 800px.
- evidence: read
- severity: medium
- size: function
- cause: main-axis pixel placement is carried into the frame and outranks its generated share
- confidence: sure

## i3 floating siblings disappear when passed in their saved field
- where: src/nuts/tree-scenarios/presets/i3.ts:37 (fromI3Layout)
- scenario: Pass a parsed workspace with a tiled Editor under nodes and a floating Palette under floating_nodes. The typed workspace value is structurally assignable to I3Node. The translator returns a preset containing only Editor even though it promises to reject floating windows.
- evidence: read
- severity: medium
- size: function
- cause: validation only visits the tiled nodes array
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
