## Removing a Panel's container prop can throw while it still hosts a dropped child
- where: src/react/presets/panel/Panel.tsx:139 (Panel)
- scenario: Give a panel `container` and `acceptsDrops`, drop an existing pane into it, then turn off the container prop. The pane still belongs to the panel even if the caller removes all of the panel's JSX children. Reconciliation calls `removeContainer`, which throws `container-not-empty` from the layout effect and breaks the panel instead of preserving the live container until the child can be moved out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capability removal assumes JSX owns every store child
- confidence: sure

## Adding the first order prop to a mounted flow pane never updates its CSS slot
- where: src/react/presets/layout-hooks.ts:32 (usePresetFlowLayout)
- scenario: Render two panels without order props inside a flex flow zone. Change the second panel's order to `-1` from local React state. The registry reports the new value and sibling reconciliation moves the second panel before the first in childOrder. The flow hook checks the immutable order captured by each node's factory, so it still publishes no CSS order and the second pane stays visually last.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx, src/react/presets/zone/Zone.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: flow ordering is enabled from registration-time node data instead of current child declarations
- confidence: sure

## Reordering one flow pane also relocates a different pane that was raised
- where: src/react/presets/layout-hooks.ts:40 (usePresetFlowLayout)
- scenario: Start a flex flow zone with store and visual order A, B, C, D and enable click raising. Raise A, so store order becomes B, C, D, A while visual order stays A, B, C, D. Now reorder D before B through the store or the zone's reorder drop. The hook clears the saved slots, producing visual order D, B, C, A. The untouched pane A also jumps to the end, even though its earlier raise was only supposed to affect paint depth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a non-raise reorder discards all saved CSS slots
- confidence: sure

## A controlled desktop pane can get stuck zoomed when taking over an existing placement
- where: src/react/presets/reconcile.ts:58 (usePresetReconciler)
- scenario: Zoom a desktop Panel using its built-in affordance while placement is uncontrolled. Then switch to `onPlacementChange={setPlacement}` with an initially unset placement and press Zoom again to restore. The callback's complete bag omits the cleared zoom record and any zoom-only coordinates or size. Feeding it back as instructed only merges the bag, because there are no previous controlled keys to delete. The store retains the zoom record and the next press still tries to restore the same zoom.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: callback-driven deletion only tracks keys previously supplied by the placement prop
- confidence: sure

## A CSS flow preset uses an inactive strategy axis for drop hit-testing
- where: src/react/presets/shell/PresetShell.tsx:85 (PresetShell)
- scenario: Use a horizontal strip Zone with `config={{ axis: 'x' }}` and switch it to `hints={{ render: 'flow' }}` with a vertical flex column. Keep `acceptsDrops` enabled. The shell still hands the drag hit-test the strip's horizontal axis, so vertical gaps are treated as cross-axis gaps and a custom drop callback receives `axis: 'x'`. In flow mode the rendered column should determine the direction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a persisted strategy option overrides CSS axis inference in flow mode
- confidence: sure

## A pinned pane can hold one slot in the store and appear in another in CSS flow
- where: src/react/presets/layout-hooks.ts:29 (usePresetFlowLayout)
- scenario: In a two-pane flex row rendered by a flow Zone, give the second Panel `pinned={0}`. The pin puts the second panel in slot zero in childOrder. With no sort, order, raise or reorder options, the flow hook emits no CSS order. The first pane still draws first, so apparent slot zero disagrees with the slot the pin holds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flow slot management ignores pinned children
- confidence: sure

## A retained destroyed preset still renders or tries an illegal lifecycle transition
- where: src/react/presets/shell/PresetShell.tsx:148 (PresetShell)
- scenario: Call `store.getNode(id)?.lifecycle.send('destroy')` on a root Zone while its JSX stays mounted. The store's structural-observer tests establish that this supported transition retains the registered record. The shell only conceals hidden or unregistered nodes, so the destroyed root can keep rendering its chrome. If the Zone has `hidden={false}`, its next prop reconciliation additionally calls showNode on the terminal state and throws.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts
- size: line
- cause: preset visibility and prop reconciliation omit the destroyed state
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
