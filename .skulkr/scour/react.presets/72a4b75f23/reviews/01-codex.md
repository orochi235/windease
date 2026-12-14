## A panel's store capability survives removal of its container prop
- where: src/react/presets/panel/Panel.tsx:119 (Panel)
- scenario: Mount a tray with `container`, then remove that prop and its nested children. The tray stops laying out children, but remains a store container and a tray with `acceptsDrops` remains eligible to receive children. A panel mounted with the same final props is a leaf.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: design
- cause: one-way capability promotion with independently gated rendering
- confidence: sure

## Switching a recursive panel between CSS and strategy layout remounts its child presets
- where: src/react/presets/panel/PanelShell.tsx:53 (PanelShell)
- scenario: Mount a recursive panel containing an explicitly identified child panel while its strategy is unregistered, then supply a registry containing that strategy. The child's shell gains a measurement wrapper and an absolute wrapper, remounting its content. Any nested preset with a fixed ID can then register with a fresh owner token before its old instance cleans up, producing a duplicate-ID error.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts, src/react/presets/shell/PresetShell.tsx
- size: function
- cause: child wrapper presence tied to active layout
- confidence: sure

## Adding a viewport or fit frame remounts the zone subtree
- where: src/react/presets/zone/ZoneShell.tsx:177 (ZoneShell)
- scenario: Mount a strip zone with CSS sizing and a child panel with an explicit ID, then supply a designed viewport and fit mode. The frame inserted above the existing shell replaces its subtree, so the new child tries to register before the old child's passive cleanup and can throw a duplicate-ID error. Stateful plain children also lose their state.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: optional frame changes React ancestry
- confidence: sure

## A numeric preset pin can throw before the siblings that make its slot valid register
- where: src/react/presets/reconcile.ts:37 (makeReconciler)
- scenario: Mount a zone with two panels in JSX and give the first panel `pinned={1}`. The first panel registers, then immediately tries to pin against a one-child order and throws `PinIndexError`. Slot 1 exists in the declared two-child layout and should be held once both siblings are registered.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: numeric pins applied before sibling registration finishes
- confidence: sure

## An imperative strategy switch can leave a zone or recursive panel stuck in CSS layout
- where: src/react/presets/zone/Zone.tsx:123 (Zone)
- scenario: With `grid` registered, mount a zone with an unregistered strategy ID and then call `store.setStrategy(zoneId, 'grid')`. The binding only reads strategy ID during render and its own selector only watches sizing, so the store update alone leaves the layout host disabled. A later unrelated React render can suddenly place the children. A recursive Panel has the same gap.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: function
- cause: layout host enablement reads an unsubscribed strategy ID
- confidence: sure

## A CSS-laid-out preset keeps stale drop intent options after a store config update
- where: src/react/presets/shell/PresetShell.tsx:64 (PresetShell)
- scenario: Mount an `acceptsDrops` flow zone with two children, then enable `drop.stack` via `store.updateContainerConfig`. A config-only change replaces the zone record but leaves the child records and the shell's selected fields alone, so its drop target still uses the previous setting and inserts on a centre drop instead of stacking.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: drop registration reads config without subscribing to it
- confidence: sure

## Toggling draggable replaces the panel's content subtree
- where: src/react/presets/panel/PanelShell.tsx:94 (PanelShell)
- scenario: Type into an uncontrolled input in a panel, then turn `draggable` on. Adding the DragHandle ancestor remounts the input, discarding its value and focus. If a recursive panel contains an explicitly identified child preset, the same toggle can instead cause a duplicate-ID error before the old instance's cleanup.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragHandle.tsx
- size: function
- cause: drag handle enablement changes React ancestry
- confidence: sure

## The element split preview ignores a sticky pane's visible position
- where: src/react/presets/shell/SplitPreview.tsx:14 (SplitPreview)
- scenario: Scroll a horizontal strip with a sticky leading pane, then hover a split band on that pane with `splitPreview="element"`. The DOM hit test sees the pane held at the scroll edge, but the shade is computed from its unscrolled rect and paints off the pane, potentially outside the visible viewport.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: overlay uses raw placements while pane chrome applies sticky offsets
- confidence: sure

## A root zone silently accepts the reserved placement.pinned key
- where: src/react/presets/reconcile.ts:33 (makeReconciler)
- scenario: Give a root Zone `placement={{ pinned: 0 }}`. The membership guard skips the validator, so the render succeeds. The documented generic placement prop contract calls for the dedicated-pin error on either preset, and the same Zone throws as soon as it is used nested.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: placement validation sits behind the membership guard
- confidence: sure

## A panel's first container declaration ignores an existing capability's different strategy
- where: src/react/presets/panel/Panel.tsx:97 (Panel)
- scenario: Mount a leaf Panel, promote its store node with `store.ensureContainer(id, 'strip', {})`, then render the same Panel with `container={{ strategyId: 'grid', config: { cols: 2 } }}`. The render-time promotion branch sees the existing capability and skips it. The reconciler uses `grid` as both old and new values and applies the grid config to a container that still runs strip.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: absent previous declaration defaults to the requested strategy
- confidence: sure

## Changing a zone's kind updates its CSS class while the store keeps its original kind
- where: src/react/presets/zone/Zone.tsx:133 (Zone)
- scenario: Rerender an existing `kind="group"` zone with `kind="zone"`. The shell switches to `.windease-zone`, but the store node still says `group`, so consumers that dispatch chrome by kind or filter dragged kinds keep seeing a group.
- evidence: read
- severity: low
- fix: src/store.ts
- size: design
- cause: shell uses the live prop while node kind is initialized only at registration
- confidence: sure

## A pending React render can replace a committed panel's placement handler
- where: src/react/presets/layout-hooks.ts:13 (usePlacementControl)
- scenario: A transition renders a new placement callback and then suspends in a descendant while the old pane and seam stay interactive. Moving the seam on the still-committed layout calls the uncommitted callback via the render-mutated ref. If the pending render removed the callback, the registered control instead consumes the gesture without calling a handler or writing placement.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: registered control reads a ref mutated before commit
- confidence: likely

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
