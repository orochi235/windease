## Promoting and then demoting a panel throws when it still owns an imperative child
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Promote a panel with `container`, let a user drop another node into it, then remove the optional `container` prop. The reconcile effect calls `removeContainer`, which throws `container-not-empty` and fails the React commit. A declarative demotion needs to wait for an empty container or define how remaining children are handled.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unchecked container removal
- confidence: sure

## Dropping after the last flow pane can insert at the front after a raise
- where: src/react/presets/layout-hooks.ts:91 (usePresetFlowLayout)
- scenario: A flex zone with `raise: 'click'`, `acceptsDrops` and `renderImperative` shows A, B, C. Click A so the store order becomes B, C, A while the visible slots stay A, B, C. Drop a store-owned D after C. The hit-test translates that seam to after C in store order, yielding B, C, D, A. The move listener anchors D before its next store sibling A and renders D, A, B, C. The selected seam was after C.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: move listener uses a depth-order successor as a visual anchor
- confidence: sure

## Flow order retains removed IDs and reuses their old slots
- where: src/react/presets/layout-hooks.ts:61 (usePresetFlowLayout)
- scenario: Raise a child of a flow zone, then unregister one of its other children and later register a new node with the same ID at a different slot. The effect observes moves and reorders but never removes unregisters from the held order, so the replacement inherits the previous node's visual slot. Repeatedly moving fresh nodes into the zone and unregistering them also accumulates dead IDs until the zone unmounts or leaves flow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing held-order teardown on unregistration
- confidence: sure

## The first controlled placement callback cannot clear store-owned keys
- where: src/react/presets/reconcile.ts:70 (usePresetReconciler)
- scenario: Zoom a desktop Panel using the built-in zoom affordance while its placement is uncontrolled. Enable `onPlacementChange` with a callback that feeds the returned bag into `placement`, then click restore. The result omits `zoomRecord` and the original cascaded window's `x`, `y` and `size`. With no prior declared bag, reconciliation merge-patches only the included keys. The zoomed geometry and record survive, so the first restore fails.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: controlled key deletion tracks declarations only
- confidence: sure

## Adding JSX to a flow zone can turn a prior raise into a visual reorder
- where: src/react/presets/shell/PresetShell.tsx:231 (PresetShell)
- scenario: A flex Zone with `sort={preserveStoreOrder}` and `raise: 'click'` shows A, B, C. Click A, leaving the visual slots unchanged while the store order becomes B, C, A. Append a fourth keyed Panel D in JSX. The changed registry snapshot triggers reconciliation, which preserves the store order as intended but then publishes that same depth order as the visual order. A jumps from its first slot to the third even though adding D did not request any rearrangement of the existing panes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: store-order policy copies paint depth into held slots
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
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 5 findings, files read: 15 -->
