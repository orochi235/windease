## Removing a Panel's container prop crashes if a dropped pane remains inside
- where: src/react/presets/panel/Panel.tsx:136 (Panel)
- scenario: A Panel with a strip container and acceptsDrops receives an existing pane from elsewhere in the tree. The host switches the receiving Panel back to a leaf by omitting container and removing its declared children. The dropped pane remains in the store because its JSX is owned elsewhere, so removeContainer throws container-not-empty during the commit instead of handling the occupied container.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: demotion assumes JSX child removal empties the store container
- confidence: sure

## A rejected placement prop still changes the node's metadata and hints
- where: src/react/presets/reconcile.ts:39 (usePresetReconciler)
- scenario: An existing Panel receives a metadata update and a placement bag containing pinned, for example a bag copied from a pinned pane's membership. The preset updates metadata and hints before rejecting the reserved key. Store subscribers and an error boundary can observe a partial update from the rejected prop set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: placement validation follows unrelated store writes
- confidence: sure

## A leaf Panel becomes a drop target when the store adds its container capability
- where: src/react/presets/shell/PresetShell.tsx:75 (PresetShell)
- scenario: A Panel has acceptsDrops but no container prop. The store promotes the node, for example through ensureContainer. The shared shell registers a target as soon as the capability appears, while Panel still supplies no layout or store-child renderer. The acceptsDrops prop documentation requires Panel's container prop, yet the resulting target can receive children the preset cannot display.
- evidence: read
- severity: low
- fix: src/react/presets/panel/PanelShell.tsx
- size: line
- cause: target eligibility checks the store capability alone
- confidence: sure

## Reordering a flow Panel updates the store without moving its displayed children
- where: src/react/presets/panel/PanelShell.tsx:65 (PanelShell)
- scenario: Give a recursive Panel hints.render='flow', use flex to arrange its nested panes, and set container.config.reorder=true with acceptsDrops and a DragProvider. Drag the first pane after the second. The store reorders childOrder and PresetShell preserves that store order, but PanelShell never passes a flowOrder map, so the panes stay in their original JSX order. The same arrangement in a flow Zone supplies CSS order and follows childOrder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow order projection is implemented only in ZoneShell
- confidence: sure

## A flow Panel's draggable toggle changes whether flex and grid can arrange its panes
- where: src/react/presets/panel/PanelShell.tsx:113 (PanelShell)
- scenario: Put nested panes inside a recursive Panel with hints.render='flow' and style.display='flex'. Enabling draggable inserts a real drag-handle box between the flex container and all the panes, so they cease to be flex items and ordinary blocks stack inside the handle. Flow mode promises to leave pane arrangement to the supplied CSS, and enabling a grip should preserve it.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragHandle.tsx
- size: design
- cause: whole-panel grip supplies an intervening layout box
- confidence: sure

## A flow Zone omits the store children supplied through renderImperative
- where: src/react/presets/zone/ZoneShell.tsx:168 (ZoneShell)
- scenario: Use the documented flow Zone pattern with an existing store and a renderImperative callback for registered children. A visible store-only child has no rect in flow mode, so its renderer is skipped. If it has sizing hints, it is instead rendered off screen as a measurement candidate even though flow has no strategy that can place it. Declared siblings appear normally under CSS.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: imperative rendering treats missing geometry as a reason to withhold the child in flow
- confidence: sure

## A self-measuring Panel clips scroll overflow before its outer scroller can reach it
- where: src/react/presets/panel/PanelShell.tsx:101 (PanelShell)
- scenario: Follow the README's scroll-overflow setup with a sized overflow:auto wrapper, the shipped stylesheet, and a recursive Panel with a vertical strip, overflowMode='scroll', and children taller than its viewport. Omit scrollRef so the Panel measures itself. PanelShell keeps the Panel at its measured height and inserts a ScrollExtent inside it, but .windease-panel has overflow:hidden. The outer scroller cannot reach the extra panes. Zone's self-measuring branch releases the clip while preserving the measured size.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the self-measuring overflow branch preserves the preset's default clip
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
