## A flow Panel accepts reorders that its children never display
- where: src/react/presets/panel/PanelShell.tsx:62 (PanelShell)
- scenario: Put two JSX panels in a container Panel with `config: { reorder: true }`, CSS flex layout, and `acceptsDrops`. With no strategy registry the children are in flow. An accepted drag changes the store's child order and sibling reconciliation preserves that order, but the DOM stays in JSX order and neither child gets a CSS order. The panes should visibly swap, as they do in a flow Zone.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: Flow order is published only by ZoneShell
- confidence: sure

## A self-measured Panel clips its scroll-mode children
- where: src/react/presets/panel/PanelShell.tsx:100 (PanelShell)
- scenario: Use the shipped stylesheet and put a 100px-tall Panel with a vertical strip in scroll mode and two 100px children inside an ancestor scroller, leaving the Panel to measure itself. The shell keeps its 100px height and emits a 200px spacer, but the stylesheet's overflow:hidden clips the second pane and the spacer inside the Panel. The overflow should extend into the ancestor's scroll area, as it does with a self-measured Zone.
- evidence: read
- severity: medium
- size: line
- cause: Self-measured overflow branch retains shell clipping
- confidence: sure

## Flow Zones mount invisible imperative content for a measurement they cannot use
- where: src/react/presets/zone/ZoneShell.tsx:167 (ZoneShell)
- scenario: An imperative panel with `sizing: { h: 'content' }` is visible under a flow Zone that supplies `renderImperative`. It has no placement and enters the offscreen measurement branch, even though the flow host has no strategy or measurement observer to consume the result. The same happens when that Zone switches from placed to flow. The callback mounts invisible content under a contract that renders imperative children at strategy-computed rects.
- evidence: read
- severity: low
- size: line
- cause: Offscreen measurement checks for a sizing hint without checking for a placing host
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

<!-- done: 3 findings, files read: 14 -->
