## Removing a Panel's container prop throws if the panel still owns store children
- where: src/react/presets/panel/Panel.tsx:135 (Panel)
- scenario: Render a container Panel and move an existing pane into it through DnD or store.moveNode. Switch the Panel back to a leaf by omitting its container prop. The moved pane still belongs to it, so the layout-effect reconcile throws container-not-empty instead of retaining the occupied capability or handling its children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional removal of an occupied capability
- confidence: sure

## A content-sized imperative child loses its mounted state when hidden before its first placement
- where: src/react/presets/zone/ZoneShell.tsx:153 (ZoneShell)
- scenario: A visible imperative child with content sizing is withheld by a bounded layout and rendered offscreen for measurement. Hide it while it is still withheld, then show it again. Its renderImperative subtree remounts and loses component state even though it was already mounted before the hide.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retention tracks placed children but omits offscreen measurement mounts
- confidence: sure

## Changing an imperative pane's content-sizing hint remounts its editor
- where: src/react/presets/zone/ZoneShell.tsx:200 (ZoneShell)
- scenario: Type a draft into an uncontrolled input returned by renderImperative, then enable content-based height through store.setHints. The pane still has the same ID and placement wrapper, but React replaces the rendered child with a MeasuredContent ancestor and remounts the input, losing the draft.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional measurement wrapper changes the child tree
- confidence: sure

## A container Panel publishes focus geometry for children it never renders
- where: src/react/presets/panel/PanelShell.tsx:58 (PanelShell)
- scenario: Register and show a focusable store-only child under a container Panel alongside JSX-declared panes. The strategy gives it a slot and the Panel publishes that slot for keyboard navigation even though its render has no chrome for the store-only child. An arrow toward the vacant slot can select a node with no rendered focus target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unfiltered placement map used for focus geometry
- confidence: sure

## Raising a pane on focus changes its CSS flow slot
- where: src/react/presets/layout-hooks.ts:25 (usePresetFlowOrder)
- scenario: A flex or grid flow Zone has config raise: 'focus'. Focus its first pane. The store moves that pane to the end of childOrder for stacking, and the preset uses the new rank as CSS order, moving the pane on screen. Container's flow renderer treats a raise as a depth change and keeps the pane in its flow slot.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: one store rank drives both placement and depth
- confidence: sure

## A controlled Panel loses its seam callback after a move out and back
- where: src/react/presets/layout-hooks.ts:47 (usePlacementControl)
- scenario: Keep a Panel with onPlacementChange mounted in its original JSX. Move it to another container through the store, then move it back on a later turn. The original host deletes the placement control after departure, but the hook's effect dependencies are unchanged on return. A seam drag now writes the Panel's placement directly instead of calling onPlacementChange.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registration tracks context identity but not membership changes
- confidence: sure

## Files read

src/react/presets/defined.ts
src/react/presets/drop-bag.ts
src/react/presets/index.ts
src/react/presets/layout-hooks.ts
src/react/presets/panel/Panel.tsx
src/react/presets/panel/PanelShell.tsx
src/react/presets/props.ts
src/react/presets/reconcile.ts
src/react/presets/shell/AbsoluteWrapper.tsx
src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 6 findings, files read: 14 -->
