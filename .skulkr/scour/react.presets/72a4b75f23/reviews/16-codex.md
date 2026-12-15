## A plain flow preset does not show the order it commits
- where: src/react/presets/layout-hooks.ts:25 (usePresetFlowOrder)
- scenario: Use the README's CSS-grid flow Zone under GeometryProvider and FocusProvider, focus its first pane and press Shift+Right. The move handler writes the new childOrder, but the preset emits no CSS order because neither pointer reorder nor raise is configured. The cards stay in their original grid cells, and a later shell reconcile can restore JSX order. The documented keyboard move should put the pane in the adjacent cell.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: CSS order and store order preservation are gated on pointer reorder and raise
- confidence: sure

## A flow preset moves panes to new CSS slots when focus raises them
- where: src/react/presets/layout-hooks.ts:28 (usePresetFlowOrder)
- scenario: Put two focusable panes in a CSS flex row with config.raise set to 'focus'. Click the first pane. Raising appends it to childOrder, which the hook translates into CSS order, so the pane jumps to the end of the row during focus. Raise should alter stacking rank while holding the pane's position, as the flow Container path does.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: one store order drives both stacking rank and flow slots
- confidence: sure

## Zone's type accepts a missing strategy for placed mode
- where: src/react/presets/zone/Zone.tsx:23 (ZoneProps)
- scenario: Render a Zone with a className and children, leaving out strategyId and hints. The call typechecks, but registration throws. The placed form requires strategyId, while the documented flow form can omit it.
- evidence: read
- severity: low
- fix: src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: strategyId is optional independently of hints.render
- confidence: sure

## An initially withheld imperative editor remounts when hidden
- where: src/react/presets/zone/ZoneShell.tsx:158 (ZoneShell)
- scenario: A stack's inactive tab is registered imperatively with hints.sizing set to content. Zone mounts its editor in an offscreen measurement box. Hide that tab before activating it. The editor unmounts because the retention set only records children with placements. Showing the still-inactive tab mounts a fresh editor, losing its local state. The same hide keeps a previously placed tab mounted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the retained-child predicate omits offscreen measurement renders
- confidence: sure

## Feeding a controlled resize back to a pinned Panel throws
- where: src/react/presets/layout-hooks.ts:49 (usePlacementControl)
- scenario: Use a strip with affordances and a Panel with pinned={true}, a placement state object and onPlacementChange={setPlacement}. Drag a seam beside the pane. The adapter forwards the whole proposed store bag, which contains the reserved pinned field. Passing that bag back as placement, as Panel documents, throws in assertPlacementProp. The callback should provide a bag the Panel accepts.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: function
- cause: controlled callback exposes a reserved store field excluded from the React input
- confidence: sure

## Feeding back a controlled placement loses deletions
- where: src/react/presets/reconcile.ts:52 (usePresetReconciler)
- scenario: Use a controlled Panel in a desktop Zone with zoom controls, letting the window start cascaded at its preferred size. Feed every onPlacementChange bag back as the placement prop. Zooming writes x, y, size and zoomRecord. Restoring proposes their removal, but the callback represents the removal as absent keys and reconcilePlacement merge-patches the bag. The window stays zoomed instead of returning to its cascade and preferred size.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: function
- cause: a controlled replacement bag is applied as a merge patch
- confidence: sure

## Removing Panel's container prop throws when it has store-owned children
- where: src/react/presets/panel/Panel.tsx:136 (Panel)
- scenario: Mount a Panel with a container declaration, register and show a child in that container through the store, and then remove the container prop while leaving the Panel mounted. The reconciliation calls removeContainer, which throws because the child remains. A declarative capability change needs to preserve the store-owned child or handle its disposition before demotion.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: demotion assumes every child was unmounted by the same JSX update
- confidence: sure

## Passing copied node metadata can break preset registration and teardown
- where: src/react/presets/reconcile.ts:44 (usePresetReconciler)
- scenario: Duplicate a declarative panel by reading the original's public node.meta and passing it to a new Panel with a different id. The source metadata contains the owner marker stamped by useNodeBinding and exposed by getNode and serialize. Registration stamps a fresh token, then setMeta immediately overwrites it with the source token. The new binding skips show and teardown because its token no longer matches, leaving an orphan store record on unmount. Copying metadata should preserve the new panel's registration and lifetime.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: public metadata reconciliation can overwrite the private ownership marker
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
