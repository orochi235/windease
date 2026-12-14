## Adding a viewport remounts the zone's descendants
- where: src/react/presets/zone/ZoneShell.tsx:176 (ZoneShell)
- scenario: Mount an observed-size zone with a nested Panel, then pass a fixed viewport when the user switches to a designed layout. The new frame div replaces the existing shell subtree, resetting child state and potentially colliding with the still-registered Panel during render.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: conditional frame ancestor
- confidence: sure

## Promoting a panel remounts its existing content
- where: src/react/presets/panel/PanelShell.tsx:80 (PanelShell)
- scenario: A mounted tray Panel contains a text editor inside a nested preset after gaining container capability without a registered strategy. Make that strategy available through the registry. The nested preset changes from an unboxed shell to an AbsoluteWrapper with a measurement box, so its editor remounts despite PanelShell's state-preservation contract.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/presets/layout-hooks.ts
- size: function
- cause: no stable child layout scope before placement starts
- confidence: sure

## A root Zone silently accepts the reserved pinned placement key
- where: src/react/presets/reconcile.ts:33 (makeReconciler)
- scenario: Render a root Zone with placement={{ pinned: 0 }}. The membership guard skips the entire bag, so the same invalid prop that throws on a nested Zone is silently accepted on the root, contrary to the generic placement contract in docs/concepts.md.
- evidence: read
- severity: low
- size: line
- cause: validation happens after the membership guard
- confidence: sure

## A flow zone uses the old strategy axis for drop insertion
- where: src/react/presets/shell/PresetShell.tsx:69 (PresetShell)
- scenario: Switch a horizontal strip with config={{ axis: 'x' }} to hints={{ render: 'flow' }} and arrange its panes in a CSS column. Drops still compare x midpoints because the forwarded axis takes precedence over the measured flow axis. Moving the pointer down the column fails to select the corresponding seams.
- evidence: read
- severity: medium
- size: line
- cause: configured axis forwarded in flow mode
- confidence: sure

## An imperative strategy change can leave a zone in flow indefinitely
- where: src/react/presets/zone/Zone.tsx:123 (Zone)
- scenario: Render a Zone naming a strategy absent from the registry, with a registry that does contain strip. Call store.setStrategy(zoneId, 'strip'). The zone reads the strategy without subscribing, and its inactive shell has no layout host that can observe the change. With no unrelated render, the children stay in flow despite the registered strategy.
- evidence: read
- severity: medium
- size: line
- cause: render mode gated by an unsubscribed store read
- confidence: sure

## Removing a panel's container prop leaves a live container in the store
- where: src/react/presets/panel/Panel.tsx:119 (Panel)
- scenario: Render a container Panel with acceptsDrops, then remove its container prop to make it a leaf. Its layout host stops, but its store node still has a container and the shell keeps registering it as a target. A drop can land children in the apparent leaf with no layout to display them.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx, src/store.ts
- size: design
- cause: declarative capability is only added
- confidence: sure

## Removing the lock prop leaves the old permissions in force
- where: src/react/presets/reconcile.ts:36 (makeReconciler)
- scenario: Render a Panel with lock={{ move: true }} while an editing mode is active, then omit lock when the mode ends. The previous lock remains on the store node and rejects drags. The declarative guide says dropping the prop removes it.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx, src/react/presets/zone/Zone.tsx
- size: function
- cause: prop omission is ignored after a declared lock
- confidence: sure

## Split shading uses the unscrolled position of a sticky pane
- where: src/react/presets/shell/SplitPreview.tsx:14 (SplitPreview)
- scenario: In a scrolling strip Zone with a sticky first pane and splitPreview="element", scroll away from the start and hover the sticky pane's split band. AbsoluteWrapper moves the pane with the scroll offset, while the split shade uses the original layout rect and appears displaced or clipped.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: preview ignores sticky inset and layout scroll
- confidence: sure

## A container Panel stays in flow after its flow hint is removed
- where: src/react/presets/panel/Panel.tsx:95 (Panel)
- scenario: Render a container Panel with strategyId 'strip' and hints={{ render: 'flow' }}, then omit hints to let strip position the children again. The shared hints reconciler never removes the prior render key, so ContainerHost keeps returning flow. A Zone explicitly clears that key for the same prop change.
- evidence: read
- severity: medium
- size: function
- cause: missing reconciliation for removal of a declared render hint
- confidence: sure

## Click-to-raise keeps using the old parent config
- where: src/react/presets/shell/PresetShell.tsx:127 (PresetShell)
- scenario: Use a flow Zone with raise: 'click', mount its panels, then remove raise through store.updateContainerConfig. No subscribed field in the panel changes, so its existing click handler keeps calling store.raise. The handler checks membership and the arrange lock at click time but never checks the current raise setting.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: function
- cause: click handler captures a config decision without subscribing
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

<!-- done: 10 findings, files read: 14 -->
