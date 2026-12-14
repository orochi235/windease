## Removing a Panel's container prop can leave its declaratively configured capability behind
- where: src/react/presets/panel/Panel.tsx:120 (Panel)
- scenario: Mount a leaf Panel, promote it with `store.ensureContainer`, and then pass a `container` prop to declare its strategy and config. Remove that prop while the container is empty. The reconcile applies the declaration but never records it, so dropping the prop leaves the Panel as a container. The same prop sequence removes the capability if JSX created it.
- evidence: read
- severity: low
- fix: src/react/presets/panel/Panel.tsx
- size: line
- cause: only initial registration and JSX capability creation mark the container declaration
- confidence: sure

## Reordering children in a flow Panel changes the store order but leaves the panes in place
- where: src/react/presets/panel/PanelShell.tsx:64 (PanelShell)
- scenario: Give a container Panel `hints={{ render: 'flow' }}`, a flex row, and `config: { reorder: true }`. Drop the first child after the second in the same Panel. The new order reaches the store and sibling reconciliation preserves it, but neither the DOM order nor the CSS order changes. The same setup with a Zone paints panes in store order.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: only ZoneShell publishes flowOrder for CSS placement and subsequent hit-tests
- confidence: sure

## Switching a Zone to flow unmounts children supplied through renderImperative
- where: src/react/presets/zone/ZoneShell.tsx:164 (ZoneShell)
- scenario: Show an imperatively registered panel in a Zone through `renderImperative`, then switch the same Zone to `hints={{ render: 'flow' }}` to let a CSS grid arrange it. The child remains visible in the store but its chrome is removed, losing any local React state. A flow container should render its visible children in flow so CSS can arrange them.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: function
- cause: imperative rendering requires a strategy rect and the no-rect wrapper has no imperative chrome marker
- confidence: sure

## A Zone applies fitted CSS even when it has no viewport to fit
- where: src/react/presets/zone/ZoneShell.tsx:113 (ZoneShell)
- scenario: Add `fit="contain"` to a flow Zone with content in a normal page section and omit `viewport`. The view binding ignores the fit because it has no designed viewport, but the shell makes the content absolute inside a clipping frame. In an auto-height section the content no longer supplies height and can disappear. The Zone should keep its normal in-flow sizing when fitting is ignored.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: CSS and overflow decisions use the raw fit prop while the view binding also requires a viewport
- confidence: sure

## A pending pin can miss an unlock after a move to a different parent
- where: src/react/presets/panel/Panel.tsx:148 (Panel), src/react/presets/zone/Zone.tsx:166 (Zone)
- scenario: Render a preset with an explicit parent ID and a pending numeric pin under an arrange-locked parent. Move the node to another arrange-locked container, then unlock the destination without rerendering the preset's parent component. Arrange does not block the move. The outer preset reads membership without subscribing to it, so it still listens for unlocks from the previous parent and the pin remains unapplied. The inner shell sees the move but cannot rerun the outer preset's reconciliation.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx, src/react/presets/zone/Zone.tsx
- size: function
- cause: lock subscription target uses an unsubscribed membership read
- confidence: sure

## A self-measured Panel clips scroll overflow before its enclosing scroller can display it
- where: src/react/presets/panel/PanelShell.tsx:101 (PanelShell)
- scenario: Put a fixed-height recursive Panel inside an ordinary CSS scroller and use a vertical strip with three 100px panes and `overflowMode: 'scroll'`. With no `scrollRef`, Panel measures its own height and adds an extent spacer, but its shipped `overflow: hidden` clips both spacer and lower panes. The enclosing scroller cannot reach them. The equivalent self-measured Zone sets visible overflow while preserving the measured height.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx
- size: line
- cause: the self-measured extent branch keeps the default Panel clipping
- confidence: sure

## A nested Zone loses its pan offset in focus geometry after switching to flow through the store
- where: src/react/presets/zone/ZoneShell.tsx:219 (ZoneShell), src/react/presets/zone/Zone.tsx:163 (Zone)
- scenario: Give a nested Zone a registered strategy and `view={{ x: 80, y: 0, scale: 1 }}`. Switch it to flow with `store.setHints(id, { render: 'flow' })` while keeping the viewport and view. Its children visibly pan, but when the outer layout publishes the Zone's slot, flow geometry composes the children against that slot without the 80px pan. Directional focus across neighboring panes can choose a target using the old position. Declaring the same flow hint in JSX passes the view to the flow measurement.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/Zone.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: the shell selects a layout path using the JSX hint while the host selects a mode using the store hint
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

<!-- done: 7 findings, files read: 14 -->
