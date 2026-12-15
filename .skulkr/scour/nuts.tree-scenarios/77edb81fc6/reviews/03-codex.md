## Generated suffixes can collide with a name already used
- where: src/nuts/tree-scenarios/presets/ids.ts:18 (idMint)
- scenario: Import tabs titled Editor 2, Editor, and Editor in that order → the first and third tabs both receive editor-2, so the preset cannot register all three panels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: counters track requested bases without reserving emitted IDs
- confidence: sure

## Emacs side windows with the same slug produce duplicate node IDs
- where: src/nuts/tree-scenarios/presets/emacs.ts:57 (emacsFrame)
- scenario: Put buffers named foo.ts and foo-ts in two side slots → both become foo-ts, the later metadata replaces the earlier entry, and both panels cannot be registered. A side buffer can also collide with an ID in the supplied main tree.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/ids.ts
- size: function
- cause: buffer slugs share the global node namespace without collision checks
- confidence: sure

## Headless layout seeds strategy state from incomplete children
- where: src/nuts/tree-scenarios/layout-tree.ts:62 (layoutTree)
- scenario: A strategy seeds widths from each child's preferredSize → initialState receives IDs alone while layout receives full items. A registered child awaiting showNode also reaches initialState even though layout excludes it. ContainerHost seeds from full visible items.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate ID-only projection with a different lifecycle filter
- confidence: sure

## Nested strategies use the reserved footprint of a turned group as their viewport
- where: src/nuts/tree-scenarios/layout-tree.ts:78 (layoutTree)
- scenario: Turn a 200-by-100 group by 90 degrees in a strip → layoutTree runs its inner grid at the reserved 100-by-200 extent. React mounts the grid inside the drawn 200-by-100 box and rotates the box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursion discards the drawn box and rotation
- confidence: sure

## Dockview panel IDs collide with generated group and branch IDs
- where: src/nuts/tree-scenarios/presets/dockview.ts:61 (fromDockview)
- scenario: Save panel group-1 inside Dockview group 1 → both receive ID group-1 and presetToStore throws. Panel branch-0 similarly collides with the root branch.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/ids.ts
- size: function
- cause: raw panel IDs and generated container IDs share a namespace
- confidence: sure

## Dockview sizes lose their proportions when a sibling omits its size
- where: src/nuts/tree-scenarios/presets/dockview.ts:54 (fromDockview)
- scenario: Translate a horizontal 1,000px branch with child sizes 200, 300, and omitted → the first two get shares 0.4 and 0.6 and strip renormalizes when it allocates the unsized child. The sized children lose their 20% and 30% proportions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: known sizes are normalized as if they cover the entire branch
- confidence: sure

## Emacs drops a side fraction supplied on a later slot
- where: src/nuts/tree-scenarios/presets/emacs.ts:45 (emacsFrame)
- scenario: Set left slot -1 to Dired with no fraction and slot 0 to Treemacs with fraction 0.3 → the side takes 20% of frame width and the declared 30% is ignored. The per-window input accepts fractions even though one edge has one shared extent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-window fractions are reduced to the first sorted slot
- confidence: sure

## Golden Layout minimum dimensions never constrain the split panes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:59 (fromGoldenLayout)
- scenario: In a 400px row set minItemWidth to 150 and give two stacks 20% and 80% → the first stack and its active tab get 80px. Strip reads hints on its stack children, and stack gives its body to the active tab without reading the tab's minimum.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: minimum hints are below the sizing boundary
- confidence: sure

## Golden Layout flex weights are treated as unspecified sizes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:27 (goldenShare)
- scenario: Import a row with 1fr and 2fr panes → both lose their weights and split the row equally. The second should take twice the first pane's width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the parser handles percentages and legacy numbers only
- confidence: sure

## Golden Layout accepts item-level minimum sizes and drops them
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:18 (GoldenItem)
- scenario: Import a stack with minSize set to 240px into a row with a smaller global minimum → the individual floor is omitted and the row can assign the stack less than 240px.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the exposed minSize field is never read
- confidence: sure

## i3 child shares are lost under the default horizontal split
- where: src/nuts/tree-scenarios/presets/i3.ts:37 (fromI3Layout)
- scenario: Translate a parent whose layout is omitted and whose children specify percent 0.25 and 0.75 → the parent becomes a horizontal strip but the panes split it equally. Explicit splith preserves both shares.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement checks raw parent layout before the default is applied
- confidence: sure

## Empty i3 workspaces become panels
- where: src/nuts/tree-scenarios/presets/i3.ts:44 (fromI3Layout)
- scenario: Translate a workspace with type workspace, layout splith, and nodes [] → the root becomes a focusable panel without a container. layoutTree runs no root pass and the workspace cannot receive a window as a container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: container capability requires a nonempty child list
- confidence: sure

## A native Golden Layout v1 configuration has no root field to walk
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:123 (fromGoldenLayout)
- scenario: Pass a saved 1.x config with a top-level content array containing a row with width-sized panes → the input is rejected by GoldenConfig, or walk receives undefined if the JSON was parsed without a type check. The v1 fixture uses a root wrapper while advertising the saved v1 shape.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: legacy item dimensions are accepted through a v2-only config envelope
- confidence: likely

## Dockview keeps empty groups after their last panel moves away
- where: src/nuts/tree-scenarios/presets/dockview.ts:63 (fromDockview)
- scenario: Move Terminal from its single-tab group in the supplied Dockview preset to another group → the old group keeps its strip share and displays an empty area. The same applies to one-tab groups created by an edge drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: original and drop-created stacks omit empty-group pruning
- confidence: sure

## Emacs creates two side windows for one slot
- where: src/nuts/tree-scenarios/presets/emacs.ts:56 (emacsFrame)
- scenario: Give two buffers on the same edge slot 0 → the preset creates two independently pinned windows at indices 0 and 1, both reporting windowSlot 0. Displaying a second buffer in the same Emacs side and slot reuses the first window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot numbers are used only for sorting and never for slot identity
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

<!-- done: 15 findings, files read: 9 -->
