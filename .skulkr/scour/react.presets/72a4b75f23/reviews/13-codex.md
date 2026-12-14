## Reordered children of a CSS-laid-out Panel stay in their original visual order
- where: src/react/presets/panel/PanelShell.tsx:64 (PanelShell)
- scenario: Give a recursive Panel a flow layout, two JSX children, CSS flex, and container config `reorder: true`. Drag the second child before the first. The store keeps the changed child order because PresetShell preserves user arrangement, but PanelShell never publishes a flowOrder map, so the children keep their DOM order and receive no CSS order. A flow Zone with the same arrangement moves the panes.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: missing flow order projection
- confidence: sure

## A pin skipped after a store move may never apply when the new parent unlocks
- where: src/react/presets/panel/Panel.tsx:148 (Panel)
- scenario: Render a standalone Panel using its explicit parentId and two imperative parents. Its declared pin is skipped under the original parent's arrange lock. Move it to the other arrange-locked parent through the store and then unlock only the destination. Membership alone does not rerender the binding, so it still listens for unlocks on the old parent and the destination never gets the declared pin. Zone uses the same unsubscribed parent lookup.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/Zone.tsx
- size: line
- cause: parent lock listener keyed by an unsubscribed read
- confidence: sure

## Removing a Panel's container prop can crash when it still has store children
- where: src/react/presets/panel/Panel.tsx:136 (Panel)
- scenario: Open a recursive Panel with acceptsDrops, move a store-owned pane into it, and switch the Panel back to its leaf presentation by removing the container prop. The incoming pane still belongs to the Panel after React tears down its declared children. The layout-effect reconcile calls removeContainer on a nonempty container and throws container-not-empty. Demotion needs to wait until it can succeed or give the caller a way to handle the retained children.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unguarded nonempty capability removal
- confidence: sure

## A scrolling preset clips desktop windows placed left or above its origin
- where: src/react/presets/panel/PanelShell.tsx:82 (PanelShell)
- scenario: Render a recursive Panel using desktop with negative-coordinate overflow and the documented outer overflow:auto wrapper and scrollRef. Put a window partly at x=-40. The shell adds the leading margin, and the scroll wrapper can scroll over that margin, but the default windease-panel overflow:hidden clips the part of the window that occupies it. The documented behavior is that the clipped part becomes visible when the wrapper scrolls back. A Zone with scrollRef retains its default clipping too.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: line
- cause: preset chrome clips across the scroll origin margin
- confidence: sure

## A store-only tab loses its mounted state each time another tab becomes active
- where: src/react/presets/zone/ZoneShell.tsx:168 (ZoneShell)
- scenario: Render two store-owned stack tabs through renderImperative, with an uncontrolled editor in one tab. Enter a draft, activate the other tab, and switch back. The inactive editor lost its rect, so ZoneShell removed its keyed wrapper and remounted the editor with an empty draft. Preset-declared children retain their subtree when the same layout withholds them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: withheld imperative panes are omitted from the render tree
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

<!-- done: 5 findings, files read: 14 -->
