## Dockview restores the first remaining tab after closing the active tab
- where: src/nuts/tree-scenarios/presets/dockview.ts:94 (fromDockview)
- scenario: In the Outline and Timeline group of the supplied preset, add a third tab, select Timeline, select the third tab, and close it → the stack falls back to Outline. Dockview restores Timeline as the most recently used surviving tab.
- evidence: read
- severity: medium
- fix: src/store/fallback.ts, src/store/container.ts, src/layout/stack.ts
- size: design
- cause: no stack policy tracks recent tab activation
- confidence: sure

## Dockview loses floating groups when restoring a saved workspace
- where: src/nuts/tree-scenarios/presets/dockview.ts:137 (fromDockview)
- scenario: Float an editor group in Dockview and save via `api.toJSON()`. Pass the serialized object, with another group still docked, to `fromDockview` → only the docked groups under `grid.root` become nodes. The floating editor and its tabs are missing from the restore even though the save contains their group and panel records.
- evidence: read
- severity: medium
- size: design
- cause: only the docked grid is traversed
- confidence: likely

## A rotated container's descendants are reported in unrotated positions
- where: src/nuts/tree-scenarios/layout-tree.ts:78 (layoutTree)
- scenario: Lay out a strip containing a group with `hints.turn: 90`, `hints.aspect: 2` and two panes arranged side by side by the group's own horizontal strip. The renderer rotates the group about its center, so the left and right panes draw above and below each other. The returned root-coordinate `rects` still put the panes side by side, because traversal applies the offset to the group's center but never rotates descendants about it.
- evidence: read
- severity: medium
- size: design
- cause: recursive coordinates only carry translation
- confidence: sure

## The Emacs main area can take the left side window's slot
- where: src/nuts/tree-scenarios/presets/emacs.ts:88 (emacsFrame)
- scenario: Build a frame with a left side window and pass a main editor with `placement: { pinned: 0 }`, for example a pane pinned in a previous layout. The middle row declares the left window before the editor, but preset loading assigns index 0 to the editor and moves the left window to its right. The left window should occupy the left edge of the frame.
- evidence: read
- severity: medium
- size: line
- cause: inherited pin refers to a different parent
- confidence: sure

## Golden Layout's minimum body height shrinks by a tab bar after a split drop
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:162 (fromGoldenLayout)
- scenario: In the supplied v2 preset, drag a tab out of a multi-tab stack onto the top or bottom edge of a stack in a horizontal row, then shrink the resulting vertical split. An imported stack's minimum height includes 60px of body and 24px of header. The generated stack copies the source panel's 60px minimum and reserves 24px of that for the header, leaving a 36px body at its floor.
- evidence: read
- severity: medium
- fix: src/container-config.ts, src/dnd/structuralDrop.ts
- size: design
- cause: the split wrap omits the header from its minimum extent
- confidence: sure

## Removing the only tab from a one-child Golden Layout row leaves an empty split slot
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:166 (fromGoldenLayout)
- scenario: Import a root row with a side stack and a nested column containing a single component, which the translator wraps as a one-tab stack. Move that component into the side stack → the empty tab stack prunes itself, but its now-empty column remains because it only has `autoUnsplit`. The root row still allocates the empty column space instead of expanding the remaining stack.
- evidence: read
- severity: medium
- size: line
- cause: nested strips opt into unsplitting without pruning
- confidence: sure

## i3 turns a saved empty split into a focusable panel
- where: src/nuts/tree-scenarios/presets/i3.ts:47 (fromI3Layout)
- scenario: Translate a workspace with an explicitly laid-out empty container such as `{ type: 'con', layout: 'tabbed', nodes: [] }` alongside an editor. The empty tab group becomes a focusable panel named after its path. It should remain an empty tab container, or be omitted if empty groups are unsupported.
- evidence: read
- severity: low
- size: function
- cause: leaf detection ignores an explicit container layout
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
<!-- done: 7 findings, files read: 9 -->
