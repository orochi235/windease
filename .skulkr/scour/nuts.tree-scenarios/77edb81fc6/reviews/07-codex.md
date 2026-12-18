## Descendants of a turned container are reported at unrotated coordinates
- where: src/nuts/tree-scenarios/layout-tree.ts:78 (layoutTree)
- scenario: A parent places a 120×60 container turned 90° in a 60×120 footprint at the root origin. Its first 60×60 child occupies the top half of that footprint after rotation. The helper centers the 120×60 drawing box at (-30, 30), then reports the child there with negative x because it only adds offsets and never applies the ancestor's turn.
- evidence: read
- severity: medium
- fix: src/exotic-trees.test.ts
- size: function
- cause: ancestor rotation discarded during recursion
- confidence: sure

## Closing one Emacs side changes the surviving side's reserved fraction
- where: src/nuts/tree-scenarios/presets/emacs.ts:86 (emacsFrame)
- scenario: Open a 1,000px frame with a 20% side on both left and right. Close the only buffer on the left. Auto-prune removes that side, then strip normalizes the remaining 0.6 main and 0.2 right shares, widening the right side from 200px to 250px. The right side should retain its specified 20% and the main area should take the 200px released by the left side.
- evidence: read
- severity: medium
- fix: src/exotic-trees.test.ts
- size: design
- cause: a fixed saved share represents the main area's changing remainder
- confidence: sure

## A fixed-size Emacs main window overrides the side-window fractions
- where: src/nuts/tree-scenarios/presets/emacs.ts:91 (emacsFrame)
- scenario: Restore an editor with placement.size.w = 800 into a 1,000px frame with a 40% left side. The builder preserves the editor's pixel width while adding a share. Strip gives pixels priority, so the editor takes 800px and the side gets 200px. The side should take its specified 400px, leaving 600px for the editor.
- evidence: read
- severity: medium
- fix: src/exotic-trees.test.ts
- size: function
- cause: conflicting main-axis size survives frame construction
- confidence: sure

## A standalone saved i3 window imports without a layout root
- where: src/nuts/tree-scenarios/presets/i3.ts:47 (fromI3Layout)
- scenario: Import a single tiled terminal represented by a top-level con with a name and swallows and no children. The translator returns the terminal itself as the preset root with no strategy. After presetToStore, layoutTree produces neither a pass nor a terminal rectangle, and the documented Container rendering path has no children to draw. A one-window import should place the terminal under a layout root.
- evidence: read
- severity: medium
- fix: src/exotic-trees.test.ts
- size: function
- cause: the window-leaf branch also handles the translation root
- confidence: sure

## Golden Layout split slots omit their descendants' minimum extents
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:93 (fromGoldenLayout)
- scenario: In a 600px row, give a nested row 25% and its neighbor 75%. Put two panels in the nested row with minimum widths of 200px and 80px. The outer row sees only the nested row's default floor and allocates it 150px, even though the inner row needs 280px. The parent has space to honor both sides' floors and should allocate at least 280px to the nested row.
- evidence: read
- severity: medium
- fix: src/exotic-trees.test.ts
- size: function
- cause: container floors are set without aggregating child floors
- confidence: sure

## Edge drops create Golden Layout splits that allow pinning
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:161 (fromGoldenLayout)
- scenario: Drop a Golden IDE tab on the edge of another stack to create a strip with two stacks. Call setPinned on either stack in the new strip. The call succeeds because splitInto defaults the new strip to allowing pins. Pinning the same stack under an imported strip is refused, and the translator promises that no container takes pins.
- evidence: read
- severity: low
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts, src/exotic-trees.test.ts
- size: design
- cause: the pinning policy reaches the tab wrapper but is lost on the enclosing split
- confidence: sure

## New Golden Layout stacks lose the height reserved for the tab bar
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:162 (fromGoldenLayout)
- scenario: In the Golden IDE preset, drop a tab onto the bottom edge of another stack, creating a vertical split and a new one-tab stack. Drag the seam to shrink the new stack. Its wrapper inherits the panel's 60px minimum and has a 24px header, so it can leave the panel only 36px. A stack built by the importer has an 84px minimum under the same dimensions and leaves its panel 60px.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/exotic-trees.test.ts
- size: design
- cause: the split-drop recipe forwards the body floor without adding the header
- confidence: sure

## A Dockview layout with one saved group cannot split a tab onto its own edge
- where: src/nuts/tree-scenarios/presets/dockview.ts:91 (fromDockview)
- scenario: Load a valid leaf root with Editor and Terminal tabs. Drag Terminal to the bottom edge of the group body to open a second group. The root is itself a stack and has no parent strip to resolve a split onto it. The gesture can only target the existing stack. The same gesture on a group below a saved branch can resolve a split and create a separate tab group.
- evidence: read
- severity: medium
- fix: src/exotic-trees.test.ts
- size: function
- cause: a leaf-root import omits the strip that owns edge splits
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

<!-- done: 8 findings, files read: 9 -->
