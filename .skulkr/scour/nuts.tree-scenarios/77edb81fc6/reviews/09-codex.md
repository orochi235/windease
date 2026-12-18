## Descendants of a turned container are reported at unrotated coordinates
- where: src/nuts/tree-scenarios/layout-tree.ts:78 (layoutTree)
- scenario: Put a strip container with a 90-degree turn inside another strip and split the inner strip into two horizontal panes. React rotates the inner box and its children together, so the panes appear one above the other. layoutTree correctly uses the inner box's pre-turn dimensions for its strategy, but only adds offsets to put the children in root coordinates, so its rects still show them side by side.
- evidence: read
- severity: medium
- size: function
- cause: recursion carries an origin without the ancestor rotation
- confidence: sure

## A fixed width on the main pane overrides Emacs side-window fractions
- where: src/nuts/tree-scenarios/presets/emacs.ts:92 (emacsFrame)
- scenario: Reuse a main pane with placement.size.w of 600 in a 1000px frame with one left side at fraction 0.2. The strip reserves 600px for main first. The side is the only remaining proportional pane and gets 400px, although the supplied fraction calls for 200px of the frame.
- evidence: read
- severity: medium
- size: function
- cause: main retains a pixel size that takes precedence over the generated share
- confidence: sure

## Closing the active Dockview tab forgets the last-used tab
- where: src/nuts/tree-scenarios/presets/dockview.ts:94 (fromDockview)
- scenario: Import a group with tabs A, B, and C, switch to B and then C, and close C. The translated stack has no fallback that tracks activation history, so it renders A rather than returning to B as the importer documents for Dockview.
- evidence: read
- severity: medium
- fix: src/store/fallback.ts, src/store/container.ts, src/layout/stack.ts
- size: design
- cause: the generated stack has no activation history
- confidence: sure

## Removing one Emacs side enlarges the opposite side beyond its frame fraction
- where: src/nuts/tree-scenarios/presets/emacs.ts:86 (emacsFrame)
- scenario: Give the left and right sides 20% each in a 1000px frame. Remove the last left-side buffer so its group auto-prunes. The surviving weights 0.6 and 0.2 normalize to 750px and 250px. The right side should retain its 200px frame fraction, leaving 800px for main.
- evidence: read
- severity: medium
- size: function
- cause: the central remainder is stored as a share fixed at construction
- confidence: sure

## An explicit Golden Layout stack drops minimum sizes declared by its tabs
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:131 (fromGoldenLayout)
- scenario: Import a row with a 25% stack holding an editor component with minSize '300px' in an 800px viewport. The leaf gets only the global default minimum and the stack slot considers only the stack item's own minSize. The editor gets 200px even though the adjacent slot could yield 100px. The same component placed directly in the row is wrapped with its 300px floor.
- evidence: read
- severity: medium
- size: function
- cause: explicit stacks discard component minima while implicit stacks propagate them
- confidence: sure

## A single-window i3 layout produces no layout pass
- where: src/nuts/tree-scenarios/presets/i3.ts:47 (fromI3Layout)
- scenario: Import a single saved window as the root, with type 'con', name 'Terminal', and a swallows rule. The translator emits the terminal as the root pane with no container. layoutTree gives it no pass or rect, and presetScenario throws because the root has no strategy. The imported window needs a root container to give it the viewport.
- evidence: read
- severity: medium
- size: function
- cause: the leaf path also returns a bare pane for the root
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
