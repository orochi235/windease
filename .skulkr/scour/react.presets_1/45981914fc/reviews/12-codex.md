## A Panel declaration over an existing container is never marked as declared
- where: src/react/presets/panel/Panel.tsx:129 (Panel)
- scenario: Mount a leaf Panel, use the documented `store.ensureContainer` path to give it an empty container, then render a `container` prop with a different strategy and remove the prop on the next render. The declaration changes the live strategy, but `prepareContainer` only runs when the capability is absent. The live-container branch never marks the declaration, so demotion leaves the Panel hosting the new strategy. The empty-container ruling assumes that rendering a container declaration arms removal, which this path skips.
- evidence: read
- severity: medium
- size: function
- cause: declaration tracking tied to capability creation
- confidence: sure

## A metadata listener can make the preset reconcile hints against a removed node
- where: src/react/presets/reconcile.ts:78 (usePresetReconciler)
- scenario: Update the title in a mounted Panel's `meta` while it declares `hints={{ minSize: { w: 100 } }}`. A `node.metaChanged` listener unregisters the panel in response to that update. The metadata operation commits, the listener removes the node, and the same React layout effect then calls `setHints` on the missing ID and throws. If the listener registers a replacement under that ID, the old binding writes its hints onto the replacement. Reconciliation should stop once the original lifecycle is gone.
- evidence: read
- severity: medium
- size: function
- cause: node identity not checked across event-emitting writes
- confidence: sure

## A supplied scroll ref with no mounted element leaves a preset without a viewport
- where: src/react/presets/layout-hooks.ts:18 (presetViewportTarget)
- scenario: A recursive Panel keeps the same `useRef<HTMLDivElement>(null)` as its `scrollRef` while a responsive layout switches off its optional outer scroll wrapper. The Panel shell is still mounted and has a size, but the helper returns the ref object even when it resolves to null. The layout hook clears the viewport and the Panel withholds its strategy-placed children. The helper's stated fallback is to measure the shell when there is no scroll element.
- evidence: read
- severity: medium
- fix: src/react/container-layout/layout.ts, src/react/presets/panel/PanelShell.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: fallback checks ref object instead of committed element
- confidence: sure

## A move and placement write in one transaction bypass the Panel's placement control
- where: src/react/presets/layout-hooks.ts:113 (usePlacementControl)
- scenario: Mount a Panel with `onPlacementChange` and two mounted layout hosts. In a store transaction, move the panel from the first parent to the second, then use the second host's `writePlacement` to restore its saved width. That host checks truth and sees the new membership, but the control is still registered on the first host because the move event is delivered after commit. The new host writes directly to the store and skips the Panel callback.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/placement-hosts.ts
- size: design
- cause: placement control resolution lags truth membership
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

<!-- done: 4 findings, files read: 9 -->
