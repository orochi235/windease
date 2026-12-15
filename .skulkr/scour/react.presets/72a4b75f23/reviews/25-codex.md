## Flow slots retain the position of an unmounted pane when its id is reused
- where: src/react/presets/layout-hooks.ts:86 (usePresetFlowLayout)
- scenario: A CSS flow zone with raise enabled contains A, B and C. Raise A, unmount B, then add a new keyed pane with id B at the end of the list. The store appends the new B, but the held visual order still contains the old B and restores it to the middle.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: held order tracks moves but retains unregistered identities
- confidence: sure

## Removing a Panel's container prop throws when a dropped child remains
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Give a Panel a container and renderImperative, drop a store-owned pane into it, then remove the container prop to switch back to leaf mode. The binding calls removeContainer with a nonempty childOrder and throws container-not-empty from the layout effect. JSX child teardown cannot empty this tray because it does not own the dropped pane.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: declarative demotion assumes all children leave with the JSX update
- confidence: sure

## Zones and Panels reserve different space for the same undrawn store child
- where: src/react/presets/panel/PanelShell.tsx:63 (PanelShell)
- scenario: Put a visible imperative child ahead of a JSX child in the same strip, without renderImperative. A Zone lays out both as its prop documentation promises, while a container Panel filters the imperative child out before running the strategy. Replacing the Zone with a Panel changes the JSX child's size and the positions represented in the preview even though the strategy, config and store children are equivalent.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: Panel-only layout item filter
- confidence: sure

## Dropping after the last visible pane can insert at the start of a raised flow zone
- where: src/react/presets/layout-hooks.ts:91 (usePresetFlowLayout)
- scenario: A left-to-right flow zone shows A, B, C. Raise A, giving store order B, C, A while CSS keeps A, B, C. Drop an incoming D past C. The hit-test requests the store seam after C, giving B, C, D, A. The move handler uses the next store sibling A as its insertion anchor, so CSS shows D, A, B, C instead of A, B, C, D.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/seamIndex.ts
- size: design
- cause: store seam loses its original visual anchor
- confidence: sure

## A preserveStoreOrder zone moves a raised pane when JSX children change
- where: src/react/presets/shell/PresetShell.tsx:231 (PresetShell)
- scenario: Use sort={preserveStoreOrder} on a flow zone with raise enabled. Raise A in A, B, C so that the physical slots stay A, B, C while store order becomes B, C, A. Append D in JSX. The changed observed list runs preserveStoreOrder, which returns the current store order, then updateDeclaredFlowOrder copies that depth order into the CSS slots. A moves even though the sort did not request a rearrangement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: store-preserving sort treated as a new visual order
- confidence: sure

## A bulk store reorder can leave a raised flow zone in the wrong order
- where: src/react/presets/layout-hooks.ts:68 (usePresetFlowLayout)
- scenario: Start with A, B, C, D in CSS flow and raise A, yielding B, C, D, A in store. Call the public setChildOrder with A, D, B, C. The events all see the final store order but the binding treats each as a successive single-item move, leaving CSS order D, B, C, A.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/move/order.ts
- size: function
- cause: bulk reorder notifications treated as incremental moves
- confidence: sure

## A custom sort is skipped when its imperative child input changes
- where: src/react/presets/shell/PresetShell.tsx:215 (PresetShell)
- scenario: Set a stable Zone sort callback that places store-owned panes before its JSX panes using the documented currentChildIds argument. Mount JSX pane A, then register and show imperative pane B. The shell observes the same JSX list and skips the callback, leaving A, B in the store even though the sort now returns B, A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sort cache omits the imperative child set
- confidence: sure

## A raised flow pane cannot be dragged to the last visible slot
- where: src/react/presets/layout-hooks.ts:65 (usePresetFlowLayout)
- scenario: Enable reordering and raising in a horizontal flow zone with A, B, C. Raise A to get store order B, C, A while CSS keeps A, B, C. Drag A past C. The hit-test returns the final seam after C, which is already A's store slot, so the store emits no reorder event. A stays visibly first even after a successful drop.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/seamIndex.ts
- size: design
- cause: drop commits against depth order while the flow layout retains a different slot order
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

<!-- done: 8 findings, files read: 15 -->
