## Adding a container while unlocking a Panel throws during render
- where: src/react/presets/panel/Panel.tsx:122 (Panel)
- scenario: Render a leaf Panel with `lock={{ arrange: true }}`, then update it to `lock={false}` with `container={{ strategyId: 'grid' }}` and a child. The render-time promotion calls `ensureContainer` while the old lock is still in the store and throws before the binding's layout effect can apply the new lock. The simultaneous declarative unlock should allow the promotion and child registration.
- evidence: read
- severity: medium
- size: function
- cause: promotion runs before the declared unlock
- confidence: sure

## Toggling a Zone viewport remounts its descendants
- where: src/react/presets/zone/ZoneShell.tsx:177 (ZoneShell)
- scenario: Render a measured grid Zone with a stateful child or iframe, then supply a fixed `viewport` to the same Zone. The conditional frame newly wraps the entire shell and React replaces the subtree, losing child state. An explicitly identified child Panel can throw a duplicate-owner error during the replacement render, before the old child has cleaned up its registration. Switching the viewport input should preserve existing descendants.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: viewport presence changes the shell's ancestor tree
- confidence: sure

## Hiding a fitted root Zone leaves its clipping frame in layout
- where: src/react/presets/shell/PresetShell.tsx:185 (PresetShell)
- scenario: Set `hidden` on a fitted root Zone with a viewport in a flex or grid layout. The inner pane gets `display: none` while the outer fitted frame continues to take up space. The hidden Zone should release its space while retaining its mounted children.
- evidence: read
- severity: medium
- size: line
- cause: concealment applied inside the outer frame
- confidence: sure

## A pin at a later sibling's slot throws on initial mount
- where: src/react/presets/reconcile.ts:37 (makeReconciler)
- scenario: Mount a Zone whose first JSX Panel has `pinned={1}` and whose second Panel is unpinned. The binding reconciles the first Panel during its render, so `setPinned` sees a one-child order and throws `PinIndexError` before the second Panel can register. Index 1 exists in the committed sibling set and should hold the first Panel there.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: numeric pin is applied before sibling registration finishes
- confidence: sure

## Imperative content-sized panes can never get their first placement
- where: src/react/presets/zone/ZoneShell.tsx:120 (ZoneShell)
- scenario: Use a shelf-strategy Zone with `renderImperative` to render a registered, visible pane with `hints.sizing: { w: 'content', h: 'content' }` and no preferred size. The shelf withholds the pane because it has no size. The Zone skips the render and never attaches the natural-size observer that would give the pane a size. The pane should measure and then get a slot.
- evidence: read
- severity: medium
- size: design
- cause: measurement is conditional on the placement it supplies
- confidence: sure

## An imperative drop-config update can leave a flow Zone using its old hit-test
- where: src/react/presets/shell/PresetShell.tsx:64 (PresetShell)
- scenario: Render a flow Zone with `acceptsDrops` and two panes in a horizontal row, then call `store.updateContainerConfig(zoneId, { axis: 'y' })` without changing the children or React props. The shell reads the container record without subscribing to its config. No watched snapshot changes, so the target still infers the horizontal axis. It should honor the explicit vertical override on the next hit-test.
- evidence: read
- severity: medium
- size: line
- cause: own drop configuration is an unsubscribed render read
- confidence: sure

## Presets ignore supplied placements when a custom LayoutScope omits its mode
- where: src/react/presets/shell/PresetShell.tsx:183 (PresetShell)
- scenario: A custom layout host provides `LayoutScope` with `placements` containing its Panel's rect and the required `unplaced` and `settleMs` fields. The declared type permits omitting `mode`. The shell reads the rect, then bypasses AbsoluteWrapper, so the pane stays in flow. It should apply the supplied rect.
- evidence: read
- severity: medium
- size: line
- cause: wrapper eligibility checks mode but ignores the actual rect
- confidence: sure

## A Panel's first container prop can leave an imperatively promoted strategy in place
- where: src/react/presets/panel/Panel.tsx:101 (Panel)
- scenario: Give a mounted leaf Panel a `strip` container via `store.ensureContainer`, then pass `container={{ strategyId: 'grid', config: { cols: 2 } }}` to the Panel. Since the node already has the capability, render-time promotion is skipped. The first reconcile compares the new strategy with itself and applies the grid config to the strip. It should switch to grid when the prop takes ownership.
- evidence: read
- severity: medium
- size: line
- cause: missing previous declaration is treated as the incoming strategy
- confidence: sure

## Setting a Panel container to flow still installs strategy measurement boxes
- where: src/react/presets/panel/PanelShell.tsx:58 (PanelShell)
- scenario: Give a registered recursive Panel `hints={{ render: 'flow' }}` and a child with `hints.sizing` set to content. ContainerHost returns flow with no strategy running, but PanelShell still publishes `observeNatural`. The child gets an active measurement box that applies the content sizing CSS and allocates an observer. In flow, CSS should arrange the content without the strategy measurement box.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: function
- cause: Panel gates measurement on registry membership without checking flow mode
- confidence: sure

## Switching a recursive Panel to flow replaces its descendants
- where: src/react/presets/panel/PanelShell.tsx:53 (PanelShell)
- scenario: Render a recursive Panel with a working strategy and a child Panel, then change the recursive Panel's `hints.render` to `'flow'`. Its context changes from placed to flow without `preserveChildBoxes`. The child shell removes its absolute-wrapper component and React remounts the subtree, resetting state or throwing a duplicate JSX owner error for nested presets. Switching modes should keep the subtree mounted while allowing CSS to position it.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: placement wrapper identity depends on the current Panel layout mode
- confidence: sure

## A Zone can stay on its CSS fallback after the store selects a registered strategy
- where: src/react/presets/zone/Zone.tsx:123 (Zone)
- scenario: Mount a Zone naming an unregistered strategy, with the registry already containing `grid`. Call `store.setStrategy(zoneId, 'grid')` and leave the JSX unchanged. The Zone component reads the strategy ID without subscribing to it. Its layout host is disabled and cannot wake it, and subscriptions in ZoneShell only render that descendant. The Zone stays in its CSS fallback until an unrelated render, though it now names a registered strategy.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: line
- cause: the components that gate layout do not observe strategy changes
- confidence: sure

## Flow-only Zone props do not require a strategy when changing to placed mode
- where: src/react/presets/zone/Zone.tsx:85 (Zone)
- scenario: An app toggles a strategy-less Zone's hints between `{ render: 'flow' }` and `{ render: 'placed' }`. Starting in placed mode throws the required-strategy error, but switching the mounted flow Zone to the same placed props silently keeps the flow placeholder strategy and supplies no layout. Both paths should enforce the same requirement, which the props could express as a union.
- evidence: read
- severity: low
- size: design
- cause: strategy requirement exists only in the initial factory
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

<!-- done: 12 findings, files read: 14 -->
