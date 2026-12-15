## Controlled placement forgets to clear declared keys when the bag is removed
- where: src/react/presets/reconcile.ts:54 (usePresetReconciler)
- scenario: Render a controlled panel with placement={{ size: { w: 240 } }} and keep onPlacementChange installed while removing the placement prop to clear the override. Passing {} clears the old width, but omitting the prop leaves it fixed at 240 and forgets the key, so passing {} on a later render also fails to clear it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absent bag bypasses controlled deletion
- confidence: sure

## Placement controls register against the JSX parent even when membership names another host
- where: src/react/presets/layout-hooks.ts:85 (usePlacementControl)
- scenario: Render a Panel with explicit parentId and onPlacementChange outside the Zone that owns that ID, or move a controlled panel from one Zone to another while retaining its JSX owner. Resizing it through the actual destination host writes placement directly and skips the callback because the control is registered only on the enclosing layout host.
- evidence: read
- severity: medium
- fix: src/react/LayoutContext.tsx, src/container-host/placement.ts
- size: design
- cause: placement control ownership follows JSX context
- confidence: sure

## Shift-arrow reorders in a plain flow Zone are invisible or reverted
- where: src/react/presets/shell/PresetShell.tsx:194 (PresetShell)
- scenario: Put two focusable JSX panels in a CSS flex row in a flow Zone with default config and press Shift+Right on the left panel. FocusProvider writes the new child order, but the flow hook supplies no CSS order and the next sibling reconciliation can restore JSX order. The README says Shift-arrow moves still work in flow.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: flow order ownership ignores keyboard moves
- confidence: sure

## A cross-container move releases unrelated raised panes from their CSS slots
- where: src/react/presets/layout-hooks.ts:47 (usePresetFlowLayout)
- scenario: In a flow Zone with raise: 'focus', focus the first of three panes. Its store order moves to the end for paint depth, while CSS correctly keeps it first. Drop a fourth pane into the Zone. Clearing the entire saved order exposes the old raise as a positional reorder, so the first pane jumps even though the drop only inserted another pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: membership changes discard all held slots
- confidence: sure

## Removing a recursive panel's container prop throws while it has live children
- where: src/react/presets/panel/Panel.tsx:139 (Panel)
- scenario: Render a panel with a container, let another panel be moved into it through the store, then remove the container prop while keeping the outer panel mounted. The commit calls removeContainer on the occupied node and throws container-not-empty, even though every prop typechecks. The commit needs a defined transition for the occupied capability.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: demotion assumes an empty container
- confidence: sure

## A draggable panel claims touch scrolling even while its drag is locked
- where: src/react/presets/shell/PresetShell.tsx:254 (PresetShell)
- scenario: Put a draggable Panel inside a vertically scrolling region and set lock={{ move: true }}, or lock its parent with dragOut. The drag hook disables the pointer handler, but the shell still forces touch-action: none over the entire panel. A touch swipe starting there can neither drag the panel nor scroll the region.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: touch claim ignores drag availability
- confidence: sure

## A plain flow Zone ignores a declared pin's position on screen
- where: src/react/presets/layout-hooks.ts:29 (usePresetFlowLayout)
- scenario: In a CSS flex flow Zone with no sort, raise or reorder config, declare three panels in JSX order and give the third pinned={0}. The store puts it in slot zero, but managesOrder ignores pins and never sets CSS order, so users still see it third.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flow rank activation omits pins
- confidence: sure

## A Zone publishes focus geometry for a JSX pane rendered outside that Zone
- where: src/react/presets/zone/ZoneShell.tsx:170 (ZoneShell)
- scenario: Move a JSX-owned Panel from one placed Zone to another while retaining its JSX owner, as the README describes. The destination still publishes the strategy slot for keyboard navigation even though it renders no pane there. Arrow navigation can select the phantom slot and move focus to the panel's actual DOM in the source Zone.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: geometry treats global JSX ownership as local rendering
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

<!-- done: 8 findings, files read: 14 -->
