## useNodeSelector can loop on a selector documented as merely causing extra renders
- where: src/react/hooks.ts:58 (useNodeSelector)
- scenario: Select a derived object with `useNodeSelector(id, n => ({ ...n.meta }))`, as illustrated in the hot-path guide. React receives a different snapshot on consecutive reads of the same store state and can hit the maximum update depth at mount. The hook documentation describes extra renders on store mutations, so the selector should either work with a cached result or be explicitly documented as unsupported.
- evidence: read
- severity: medium
- fix: src/guide/10-06-hot-paths.stories.mdx
- size: function
- cause: uncached derived external-store snapshot
- confidence: sure

## Adding or removing a Zone viewport remounts its children
- where: src/react/presets.tsx:1062 (PresetShell)
- scenario: Render a Zone with a stateful child or nested Panel, then supply a viewport after measuring the available width in the host. The shell gains a new parent div, so React deletes and recreates the existing subtree. This resets local state and can cause a duplicate JSX owner error for a nested Panel registering before the old passive cleanup. The viewport change should resize the existing subtree.
- evidence: read
- severity: medium
- size: function
- cause: conditional frame changes DOM ancestry
- confidence: sure

## Making a Panel's layout strategy available remounts its existing children
- where: src/react/presets.tsx:1021 (PresetShell)
- scenario: Render a Panel with a container strategy and nested stateful Panels while its strategy is unavailable, then add it to the registry. PanelShell switches from no provided layout to a placed scope. Every nested Panel gains both an absolute wrapper and a measurement wrapper and remounts its content. The same children should retain their state when only their arrangement changes.
- evidence: read
- severity: medium
- size: function
- cause: missing stable child boxes in Panel layout scope
- confidence: sure

## A numeric JSX pin cannot target a later sibling's slot on mount
- where: src/react/presets.tsx:795 (makeReconciler)
- scenario: Render two sibling Panels and set `pinned={1}` on the first one. The parent will have two slots, but the first child's mounting render reconciles its pin while the parent's order only contains that child. `setPinned` throws a `PinIndexError` after the first node has already registered. The pin should apply once the sibling list exists.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: pin applied before sibling registration completes
- confidence: sure

## Adding view translation to a placed Zone inside a flow parent shifts its focus geometry twice
- where: src/react/focus/usePublishGeometry.ts:171 (usePublishGeometry)
- scenario: Nest a placed Zone with `view={{ x: 40, y: 0, scale: 1 }}` inside a CSS-arranged Zone. The flow parent publishes its child's measured rect after the 40px transform. The child adds another 40px when publishing its panels, so directional navigation compares positions 40px to the right of their rendered rectangles. The origin from a flow parent already includes the translation.
- evidence: read
- severity: medium
- size: line
- cause: measured and untransformed parent origins handled identically
- confidence: sure

## A nested Zone sharing its ancestor's scroll wrapper subtracts the scroll twice
- where: src/react/focus/usePublishGeometry.ts:174 (usePublishGeometry)
- scenario: Pass the same outer scrolling element as `scrollRef` to a root Zone and a nested placed Zone. After scrolling 100px, the root publishes the nested Zone's slot from its already-shifted measured position. The nested Zone subtracts the same 100px from that origin again, misplacing its focusable descendants relative to sibling panes.
- evidence: read
- severity: medium
- size: function
- cause: measured scroll detection only handles roots
- confidence: sure

## Natural-sized panels can stay hidden before the first content measurement
- where: src/react/presets.tsx:1152 (AbsoluteWrapper)
- scenario: Put a Panel with `hints={{ sizing: { w: 'content', h: 'content' } }}` and intrinsically sized content in a shelf Zone, with no preferred size. The first strategy pass withholds the panel because it has no measurement. The preset gives the outer wrapper `display: none`, so MeasuredContent cannot report the intrinsic size and the strategy continues withholding the panel. It should be possible to obtain the first measurement without displaying an unplaced pane.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: design
- cause: measuring inside a wrapper hidden pending measurement
- confidence: sure

## Flow Panels still install content measurement wrappers
- where: src/react/presets.tsx:416 (PanelShell)
- scenario: Give a Panel a registered container strategy and `hints={{ render: 'flow' }}`, then set `hints.sizing` on a nested Panel. The parent's host correctly reports flow mode, but its scope still exposes `observeNatural`. The nested preset inserts a real sizing div and observes it, altering the CSS-arranged subtree and creating unnecessary observer work. Flow mode promises no sizing measurement.
- evidence: read
- severity: low
- size: line
- cause: measurement callback exposed in flow mode
- confidence: sure

## Removing a Panel's flow hint leaves its strategy disabled
- where: src/react/presets.tsx:340 (Panel)
- scenario: Render a container Panel with a registered strip strategy and toggle its hints between `{ render: 'flow' }` and `{}`. Removing the declaration should return to the default placed mode, as it does on Zone. The generic hint merge leaves the old render key in the store, so the children continue to use flow and the layout and gutters never return.
- evidence: read
- severity: medium
- size: function
- cause: Panel omits the render-hint removal reconcile
- confidence: sure

## A flow preset hit-tests along its unused strategy's axis
- where: src/react/presets.tsx:907 (PresetShell)
- scenario: Switch a strip Zone configured with `axis: 'x'` to flow and arrange its Panels in a CSS column. With drops enabled, the preset still passes the horizontal axis to the drop resolver, which therefore compares horizontal midpoints even though all children line up at the same x. Dropping between rows should use the vertical arrangement, as inferred from their measured rectangles.
- evidence: read
- severity: medium
- size: line
- cause: strategy axis forwarded during flow
- confidence: sure

## Strategy changes in the store can leave presets stuck on their no-layout path
- where: src/react/presets.tsx:585 (Zone), src/react/presets.tsx:378 (Panel)
- scenario: Mount a Zone whose initial strategy is absent from the registry, then call `store.setStrategy` for it with a registered strategy. The preset's decision to create a layout host reads the store during render without subscribing to the strategy id. The disabled host cannot observe the change, and the shell's own subscriptions do not rerender the component making the decision. Without an unrelated parent render, the zone keeps using CSS flow.
- evidence: read
- severity: medium
- size: function
- cause: nonreactive strategy lookup controls host creation
- confidence: sure

## Scrolling inside a flow preset leaves keyboard navigation using old pane positions
- where: src/react/presets.tsx:928 (PresetShell)
- scenario: Use a fixed-height container Panel in flow mode and set `style={{ overflow: 'auto' }}` so its column of children scrolls inside it. Scroll down before navigating from a neighboring pane. The DOM children move relative to the Panel, but the geometry binding only remeasures on a resize, a React commit, or a change to the Panel's own published origin. The origin is unchanged by internal scrolling, so cross-pane navigation can pick a child according to its old position.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: missing scroll-driven flow measurement
- confidence: sure

## Reordering JSX Panels in a flow Zone changes store order without moving them on screen
- where: src/react/presets.tsx:758 (ZoneShell)
- scenario: Put three keyed JSX Panels in a flow Zone with `config={{ reorder: true }}`, using ordinary CSS grid auto-placement. Drag the first Panel after the third. The drop updates `childOrder` and sibling reconciliation preserves it, but Zone renders `props.children` in the same JSX order and no placement or CSS order reflects the new order. The drop should move the first pane to the end visually.
- evidence: read
- severity: medium
- size: design
- cause: flow pane order is independent of committed child order
- confidence: sure

## Declaring a container on an imperatively promoted Panel can leave the old strategy active
- where: src/react/presets.tsx:345 (Panel)
- scenario: Mount a leaf Panel, call `store.ensureContainer(id, 'grid', {})`, then render the same Panel with `container={{ strategyId: 'strip' }}`. The existing capability bypasses the promotion block, and strategy reconciliation compares the incoming id to itself because there was no previous declaration. The panel keeps running grid despite the first explicit strip declaration.
- evidence: read
- severity: medium
- size: line
- cause: first declaration used as its own previous strategy
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx

<!-- done: 14 findings, files read: 5 -->

