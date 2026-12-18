## Descendants of rotated containers are reported at unrotated coordinates
- where: src/nuts/tree-scenarios/layout-tree.ts:78 (layoutTree)
- scenario: Give a strip child container a 90° turn and put two panes in its horizontal strip → their root-coordinate rectangles still sit side by side, although the rendered panes rotate around the parent center and sit one above the other.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: recursion accumulates offsets and dimensions but omits the ancestor rotation
- confidence: sure

## A fixed width on the main Emacs pane defeats the side-window fractions
- where: src/nuts/tree-scenarios/presets/emacs.ts:90 (emacsFrame)
- scenario: At 1000px wide, pass a left side with fraction 0.2 and a main pane with placement.size.w of 600 → the strip honors the fixed 600px and gives the sole share pane the remaining 400px, although the requested side width is 200px.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: inherited main-axis pixel size takes precedence over the generated share
- confidence: sure

## Removing one Emacs side window resizes the opposite side
- where: src/nuts/tree-scenarios/presets/emacs.ts:86 (emacsFrame)
- scenario: Build a 1000px-wide frame with left and right sides each requesting 20%, then close the only pane on the left → auto-pruning removes the left side and strip normalizes the remaining 0.60 and 0.20 weights, so the right side grows to 250px. It should stay at 200px and the main area should take the freed space.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the main share permanently reserves fractions for sides that can be pruned
- confidence: sure

## An i3 split with omitted percentages can shrink a pane with a saved percentage
- where: src/nuts/tree-scenarios/presets/i3.ts:41 (fromI3Layout)
- scenario: Import a 600px horizontal split with a pane saved at 75% and a second pane with no percent → strip interprets the second pane as an unweighted arrival and assigns it the first pane's mean share, drawing two 300px panes instead of giving the saved pane 450px and the unspecified pane the remaining 150px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing imported percentages enter strip's fallback for unweighted arrivals
- confidence: sure

## A single saved i3 window has no layout pass
- where: src/nuts/tree-scenarios/presets/i3.ts:47 (fromI3Layout)
- scenario: Translate an append_layout leaf such as an Editor con with a class matcher directly as the root → the preset loads a parentless panel, and layoutTree returns no passes and no editor rectangle. A container root should give the single saved window the viewport.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the leaf conversion also returns an unwrapped panel at the root
- confidence: sure

## Golden Layout edge drops lose the defaults for the new stack's minimum size
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:162 (fromGoldenLayout)
- scenario: In the IDE preset, drag a tab onto the top or bottom edge of a stack in a horizontal row, then shrink the new tab's slot vertically → an imported stack has an 84px minimum including its title band, while the new stack created by the edge drop can shrink below that floor.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: design
- cause: import applies slot minima only to existing nodes and the drop wrapper derives its hints from the dragged tab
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
