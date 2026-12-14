## A selector that creates an object can loop without any store mutation
- where: src/react/hooks.ts:58 (useNodeSelector)
- scenario: A component selects `node => ({ title: node.meta?.title })` for an existing panel. The hook documents that a fresh result causes rerenders on mutations, but React can repeatedly read the snapshot immediately and keep scheduling updates because each read returns a new reference. Selecting multiple fields should not make the component loop on mount.
- evidence: read
- severity: medium
- size: function
- cause: uncached derived external-store snapshots
- confidence: sure

## Zones inside flow layouts publish their pan twice
- where: src/react/focus/usePublishGeometry.ts:171 (usePublishGeometry)
- scenario: A CSS-grid flow zone contains a placed zone with `view={{ x: 80, y: 0, scale: 1 }}`. The flow parent publishes the inner zone's client rect, which already includes its 80px translation. The inner zone adds another 80px when publishing its children. Arrow navigation can choose a pane in the wrong column.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: design
- cause: origins from CSS measurement and strategy placement carry different transforms
- confidence: sure

## Changing a zone's viewport can remount registered descendant presets
- where: src/react/presets.tsx:748 (ZoneShell)
- scenario: Add a fixed `viewport` to an existing measured grid zone with an explicitly identified Panel. The newly inserted frame reparents the React subtree. The replacement Panel attempts registration during render, before the old Panel's unmount cleanup, and can throw that its ID is already mounted. Ordinary child components also lose their local state on the same transition.
- evidence: read
- severity: medium
- size: function
- cause: conditional frame adds a React ancestor around mounted children
- confidence: sure

## A fitted zone still takes up a CSS grid cell after it is hidden
- where: src/react/presets.tsx:1023 (PresetShell)
- scenario: Put a fitted child Zone with a designed viewport in a CSS-grid flow Zone and set the child Zone's `hidden` prop. The inner shell becomes `display: none`, but its frame is still a grid item with an explicit width and height, so the visible siblings cannot reclaim its slot.
- evidence: read
- severity: medium
- size: line
- cause: concealment is applied inside the flow layout item
- confidence: sure

## Switching a container Panel to flow remounts its child panes
- where: src/react/presets.tsx:411 (PanelShell)
- scenario: Toggle `hints.render` from placed to flow on a Panel with a registered grid strategy and an explicitly identified nested Panel. The layout context changes to flow and `PresetShell` removes the child placement wrapper. The nested pane's content remounts and any further explicitly identified descendant presets can collide with their still-mounted store registrations. Strategy-named Zones preserve these wrappers across the same mode switch.
- evidence: read
- severity: medium
- size: line
- cause: Panel layout scope omits placement wrapper preservation
- confidence: sure

## A preset can stay in CSS flow after the store selects a registered strategy
- where: src/react/presets.tsx:585 (Zone)
- scenario: Mount a Zone using a strategy absent from the registry, then call `store.setStrategy(zoneId, 'grid')` with grid registered. The inner shell observes the changed node, but the outer Zone computes its layout enablement from an unsubscribed store read. Without a coincidental ancestor render the zone keeps rendering in flow. The equivalent Panel lookup at line 378 has the same dependency.
- evidence: read
- severity: medium
- size: function
- cause: layout enablement reads the strategy ID without subscribing to it
- confidence: sure

## Invalid placement can leave a ghost panel in the store
- where: src/react/presets.tsx:325 (Panel)
- scenario: Mount `<Panel id={pane} placement={{ pinned: 0 }} />` under a Zone, with an error boundary around the Panel. The generic bag accepts this mistake at compile time. The factory passes it straight into the node, registration mutates the parent's child order, then reconciliation throws the documented reserved-key error. With no committed Panel cleanup, the store keeps the pane and its pin after the boundary displays its fallback.
- evidence: read
- severity: medium
- size: function
- cause: placement validation runs after registration
- confidence: sure

## Removing a Panel's flow hint leaves its registered strategy disabled
- where: src/react/presets.tsx:339 (Panel)
- scenario: Render a container Panel with `hints={{ render: 'flow' }}`, then remove that prop to restore its grid. The shared hint reconciler merges supplied keys and does nothing for an omitted hint. The stored render mode stays flow and the grid never resumes. Zone explicitly clears a previously declared render hint on this transition.
- evidence: read
- severity: medium
- size: function
- cause: Panel lacks render hint removal reconciliation
- confidence: sure

## Unlocking and promoting a Panel in the same update throws
- where: src/react/presets.tsx:366 (Panel)
- scenario: Start with a leaf Panel carrying `lock={{ arrange: true }}`. In one render pass `lock={false}` and add `container={{ strategyId: 'grid' }}`. The render-time promotion calls `ensureContainer` against the old lock and throws before the commit-time prop reconciliation gets to clear it. Two separate renders with the same final props succeed.
- evidence: read
- severity: medium
- size: function
- cause: promotion reads the old lock before applying the new one
- confidence: sure

## Nested zone margins are omitted from published focus geometry
- where: src/react/focus/usePublishGeometry.ts:175 (usePublishGeometry)
- scenario: A placed nested Zone has `style={{ marginLeft: 40 }}` to offset its layout inside the parent slot. Its child pane is drawn 40px to the right of the position published to the focus registry. A child in the neighboring branch can win a directional arrow decision based on that incorrect distance. The same offset can come from the margin a nested Zone generates for negative layout overflow.
- evidence: read
- severity: medium
- size: function
- cause: nested origins assume the positioned slot and the rendered box share an origin
- confidence: sure

## The controlled Panel example reads an unknown value as a typed size
- where: src/react/presets.tsx:253 (PanelProps.onPlacementChange)
- scenario: Copy the controlled placement example from README.md, using the declared `onPlacementChange={(next) => setH(next.size.h)}` with a strip and a numeric state setter. TypeScript rejects the property access because `PlacementCommit` declares a bag with unknown values. The whole-bag callback can also supply a placement with no size key when a gesture clears it.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: example assumes a required typed size in a generic placement bag
- confidence: sure

## Flow panels still impose their children's strategy measurement styles
- where: src/react/presets.tsx:416 (PanelShell)
- scenario: Use a container Panel with `hints={{ render: 'flow' }}` as a CSS grid and give one of its child Panels `hints={{ sizing: { w: 'content' } }}` so it can also be used in a strip. The flow Panel exposes a natural-size observer, causing the child's inner box to use `inline-size: max-content` even in a narrow CSS grid track. Long text can overflow instead of wrapping. Flow is documented to leave content sizing to CSS.
- evidence: read
- severity: medium
- size: line
- cause: flow layout context still enables natural-size measurement
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx

<!-- done: 12 findings, files read: 5 -->
