## Emacs buffer names can produce duplicate window IDs
- where: src/nuts/tree-scenarios/presets/emacs.ts:57 (emacsFrame)
- scenario: Show `*Help*` in one side window and `help` in another, or show the same buffer on two sides → both windows get ID `help`, the metadata for one replaces the other, and presetToStore rejects the frame. Both windows should have independent IDs and metadata.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/ids.ts
- size: function
- cause: buffer slug used as window identity
- confidence: sure

## Dockview panel IDs can collide with generated grid IDs
- where: src/nuts/tree-scenarios/presets/dockview.ts:64 (fromDockview)
- scenario: Save group `1` containing panel `group-1` → the group and panel both receive ID `group-1`, so presetToStore throws. A panel named `branch-0` likewise collides with the fixture's root branch. The grid and panel IDs should coexist.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared ID namespace for unrelated source entities
- confidence: sure

## A generated numeric suffix can duplicate a separately requested ID
- where: src/nuts/tree-scenarios/presets/ids.ts:18 (idMint)
- scenario: Translate Golden Layout tabs titled `Log`, `Log`, and `Log 2` with no explicit IDs → they receive `log`, `log-2`, and `log-2`, causing presetToStore to reject the layout. The same titles on i3 leaves hit the same collision. All emitted IDs should be unique.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tracks base counts without reserving emitted IDs
- confidence: sure

## Tree layout initializes strategies with different children and fields than the host
- where: src/nuts/tree-scenarios/layout-tree.ts:62 (layoutTree)
- scenario: Register a pane without showing it, or supply a custom strategy that seeds state from visible panes' placement or hints → initialState sees the unshown ID and receives only IDs for shown panes, while layout and ContainerHost use complete visible LayoutItems. A strategy that stores the visible IDs to determine slots can reserve a slot for an unshown pane, leaving a hole in the tree layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate lossy projection for initialState
- confidence: sure

## Laying out a hidden root still reports its descendants
- where: src/nuts/tree-scenarios/layout-tree.ts:58 (layoutTree)
- scenario: Hide a preset's root with store.hideNode and lay out that root → the walker still runs its strategy and reports rectangles for its individually visible children. NodeRenderer returns null for the hidden root and its whole subtree, so the tree pass should report no placements.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: root lifecycle never checked
- confidence: sure

## i3 loses child percentages when the parent uses the default layout
- where: src/nuts/tree-scenarios/presets/i3.ts:37 (fromI3Layout)
- scenario: Translate a workspace with no layout field and two child windows with percent 0.75 and 0.25 → it renders a horizontal split as intended but both windows are half-width. The same tree with explicit splith gives the expected 75/25 split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement reads the raw layout while strategy reads the defaulted layout
- confidence: sure

## Golden Layout discards flex weights when sizing sibling panes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:27 (goldenShare)
- scenario: Import a row with panes sized 1fr and 2fr → both get equal width because neither receives a share. With 70% and 1fr, the strip's mean-share fallback similarly makes the panes equal instead of preserving the 70/30 division. Resolve the percentages and remaining flex space together before emitting shares.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: percentage-only conversion with no sibling allocation
- confidence: sure

## Golden Layout minimum sizes never constrain the split panes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:59 (fromGoldenLayout)
- scenario: Import a horizontal row of two components with minItemWidth 200 and resize the row to 300 pixels → the strip gives their wrapper stacks 150 pixels each. The hints are on the tabs, and stack always places the active tab in its body without reading those hints. An explicit item's minSize such as 250px is also ignored. The split panes should retain their applicable saved floors.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: floor hints never reach the nodes sized by the split
- confidence: sure

## Emacs can drop a side window's only explicit fraction
- where: src/nuts/tree-scenarios/presets/emacs.ts:45 (emacsFrame)
- scenario: Set bottom slot 0 to a shell with no fraction and slot 1 to a compilation buffer with fraction 0.3 → the bottom band takes the 0.2 default because the translator reads only the lowest slot. The only explicit size request should determine the band extent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default chosen before looking at the remaining side windows
- confidence: sure

## Emacs side shares can shrink below the configured frame fraction
- where: src/nuts/tree-scenarios/presets/emacs.ts:73 (emacsFrame)
- scenario: Request a 0.6 bottom band, with no top band → the bottom band and middle each get half the frame. Because the middle has no share, the strip gives it the existing mean share when its remainder is smaller. The band should get 60% and the middle 40%.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: middle uses strip's unsized-peer allocation instead of an explicit remainder
- confidence: sure

## Trading desk restores several docked panes at the wrong sizes even at 4K
- where: src/nuts/tree-scenarios/presets/trading-desk.ts:79 (TRADING_DESK_PRESET)
- scenario: Lay out the desk at 3840×2160 → the charts get 1074px of the 2148px center budget rather than 1440px, since the unsized ladders row picks up the charts' share and the pair normalizes to halves. The same fallback makes time and sales one third of its column rather than roughly 1200px, and the three 420px ladders share the row equally with the order book. The saved pixel-derived proportions should survive at the reference size and scale from there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relying on an unsized pane to take a remainder below the mean share
- confidence: sure

## Dockview leaves a blank split pane behind when its last tab moves away
- where: src/nuts/tree-scenarios/presets/dockview.ts:63 (fromDockview)
- scenario: Drag the fixture's sole Explorer tab from group-1 into the editor group → the empty original stack remains a child of the strip and keeps its share of the row. Dockview removes a group when its last panel leaves, letting its neighbors take the freed space. A one-tab group created by the edge-drop wrapper has the same problem later.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: imported and edge-created groups lack autoPrune
- confidence: sure

## Dockview drops which group was active in the saved layout
- where: src/nuts/tree-scenarios/presets/dockview.ts:22 (fromDockview)
- scenario: Restore DOCKVIEW_LAYOUT with activeGroup 2 → group-2 shows util.ts as its local tab, but the preset never restores it as the workspace's active panel. Changing activeGroup to 1 produces identical mechanics and data, so Explorer cannot become the restored active panel.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: design
- cause: no mapping from the active group to initial panel focus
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
