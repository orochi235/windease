## Dockview panel IDs can collide with generated container IDs
- where: src/nuts/tree-scenarios/presets/dockview.ts:64 (fromDockview)
- scenario: Save group `1` with a panel named `group-1`, or put a panel named `branch-0` anywhere under a root branch. The source has separate ID namespaces, but translation gives the panel and container the same node ID, so `presetToStore` throws instead of restoring the layout.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/dockview.ts
- size: function
- cause: shared namespace for source and synthetic IDs
- confidence: sure

## Emacs side windows can share a generated node ID
- where: src/nuts/tree-scenarios/presets/emacs.ts:57 (emacsFrame)
- scenario: Put `*Shell*` and `*shell*` in different side slots, or put the same buffer on two sides. Both windows get ID `shell`, the second metadata entry overwrites the first, and `presetToStore` throws on the duplicate instead of rendering both windows. A side buffer can likewise collide with a supplied main window ID.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/emacs.ts, src/nuts/tree-scenarios/presets/ids.ts
- size: function
- cause: IDs derived from buffer names without reserving existing IDs
- confidence: sure

## An Emacs side ignores a fraction supplied on a later slot
- where: src/nuts/tree-scenarios/presets/emacs.ts:45 (emacsFrame)
- scenario: Declare a bottom side with slot 0 omitting `fraction` and slot 1 specifying `fraction: 0.35`. The side is allocated the default 20% even though its only requested extent is 35%.
- evidence: read
- severity: low
- fix: src/nuts/tree-scenarios/presets/emacs.ts
- size: line
- cause: extent read only from the lowest slot
- confidence: sure

## The ID mint can return the same ID for a repeat and a literal suffix
- where: src/nuts/tree-scenarios/presets/ids.ts:18 (idMint)
- scenario: Translate a Golden Layout stack with tabs titled `Editor`, `Editor`, and `Editor 2`. The second and third tabs both get `editor-2`, so their metadata aliases and `presetToStore` rejects the result. Reversing the order of the last two tabs causes the same collision.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/ids.ts
- size: function
- cause: counters track base names without reserving emitted IDs
- confidence: sure

## Headless layout initializes strategy state with different children and fields than ContainerHost
- where: src/nuts/tree-scenarios/layout-tree.ts:62 (layoutTree)
- scenario: Supply a stateful strategy that initializes its per-pane state from `hints.preferredSize` or `placement`. ContainerHost seeds it with projected visible items, while `layoutTree` supplies only IDs and includes any child registered but not yet shown. Its subsequent layout receives the full visible items but uses state initialized from different inputs, so reported geometry can differ from the mounted layout.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/layout-tree.ts
- size: function
- cause: independent ID-only projection for initialState
- confidence: sure

## A hidden root still yields headless passes and descendant rectangles
- where: src/nuts/tree-scenarios/layout-tree.ts:58 (layoutTree)
- scenario: Load the trading desk, call `store.hideNode(asNodeId('desk'))`, then lay out `desk`. NodeRenderer returns nothing for that root, but `layoutTree` runs its strategy and returns coordinates for its visible children and their descendants.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/layout-tree.ts
- size: line
- cause: no lifecycle guard on the entry container
- confidence: sure

## Inherited object properties pass the strategy registration check
- where: src/nuts/tree-scenarios/layout-tree.ts:60 (layoutTree)
- scenario: Lay out a container using strategy ID `constructor` with the default registry, where no such entry was registered. Lookup returns the inherited Object constructor and execution throws when it calls `strategy.layout`, bypassing the missing-strategy error that names the ID.
- evidence: read
- severity: low
- fix: src/nuts/tree-scenarios/layout-tree.ts
- size: line
- cause: registry lookup admits inherited keys
- confidence: sure

## Dockview restoration drops the active group
- where: src/nuts/tree-scenarios/presets/dockview.ts:97 (fromDockview)
- scenario: Restore the included layout with `activeGroup: '2'` and `activeView: 'util.ts'` in that group. The stack shows `util.ts`, but the resulting store has no focused node. Saving the same layout with another active group produces identical mechanics and data.
- evidence: read
- severity: low
- fix: src/nuts/tree-scenarios/presets/dockview.ts, src/nuts/preset.ts
- size: design
- cause: group selection is ignored and presets carry no initial focus
- confidence: sure

## A Dockview stack remains in the grid after its last tab moves out
- where: src/nuts/tree-scenarios/presets/dockview.ts:63 (fromDockview)
- scenario: Move the only tab in the supplied Terminal group into the Debug Console group. The grid still allocates the Terminal group's old share to a tabless stack, whereas Dockview removes the emptied group and gives its space back to the grid. Groups created by split drops likewise lack pruning.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/dockview.ts
- size: line
- cause: no autoPrune on imported or split-created stacks
- confidence: likely

## An emptied Emacs side continues to reserve space
- where: src/nuts/tree-scenarios/presets/emacs.ts:49 (emacsFrame)
- scenario: Close both bottom buffers in the included preset. The bottom strip remains a child of `frame` with its 25% height share, so the main area stays shortened by an empty side after its last side window has been deleted.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/emacs.ts
- size: line
- cause: empty side containers are never pruned
- confidence: sure

## Golden Layout item minima are silently dropped
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:64 (fromGoldenLayout)
- scenario: Import a row with a stack sized `25%` and marked `minSize: '200px'`. When the row is 600px wide, the generated strip allocates 150px to the stack because the translator never reads its minimum. The generated tab hints come only from the global dimensions, and the strip sizes the stack rather than its tabs.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/golden-layout.ts
- size: function
- cause: per-item minimum never projected onto the sized pane
- confidence: sure

## i3 drops child percentages when a parent uses the implicit horizontal layout
- where: src/nuts/tree-scenarios/presets/i3.ts:37 (fromI3Layout)
- scenario: Import a workspace with two child windows declaring `percent: 0.25` and `percent: 0.75` and omit the parent's optional `layout`. The translator builds a horizontal strip, but applies neither share, so the windows get equal widths.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/i3.ts
- size: line
- cause: share translation reads the raw parent layout instead of its resolved default
- confidence: sure

## An empty i3 workspace becomes a panel
- where: src/nuts/tree-scenarios/presets/i3.ts:44 (fromI3Layout)
- scenario: Import `{ type: 'workspace', layout: 'splith', nodes: [] }`. The empty workspace becomes a focusable leaf with no layout strategy, so `layoutTree` cannot lay it out and a host cannot add a window under it. It should remain an empty horizontal container.
- evidence: read
- severity: low
- fix: src/nuts/tree-scenarios/presets/i3.ts
- size: function
- cause: node classification uses child count alone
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

<!-- done: 13 findings, files read: 9 -->
