## A flow Panel's children stay in their original visual order after a reorder
- where: src/react/presets/panel/PanelShell.tsx:65 (PanelShell)
- scenario: Put two child presets in a flex Panel with an unregistered flow strategy and config.reorder enabled. A same-parent drag changes childOrder and the shell preserves that order in the store, but neither child's CSS order changes. The display and subsequent DOM-based drop targeting still follow the old JSX order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing flowOrder in the panel's layout scope
- confidence: sure

## Panel omits child layout when the live node gains a container through the store
- where: src/react/presets/panel/Panel.tsx:156 (Panel)
- scenario: Mount a leaf Panel, then promote its node with store.ensureContainer using a registered strategy and render nested presets without passing a container prop. The children register under a valid container, but the panel never starts its layout host or supplies its layout to them, leaving them in CSS flow with no placements.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx
- size: function
- cause: layout and child scope gated on the declaration instead of the live capability
- confidence: likely

## A flow Zone can use a stale strategy axis for drop targeting
- where: src/react/presets/shell/PresetShell.tsx:77 (PresetShell)
- scenario: Switch a horizontal strip Zone to a CSS column with hints.render set to 'flow', retaining config.axis: 'x' so the strip can resume later. The flow hit-test still takes x as its main axis, so dragging between vertically stacked panes can pick a seam based on the pointer's horizontal position instead of its vertical position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strategy axis forwarded to DOM-arranged targets
- confidence: sure

## A scrolling Panel clips the negative side of desktop placements
- where: src/react/presets/panel/PanelShell.tsx:82 (PanelShell)
- scenario: Use desktopStrategy in a Panel with an outer scrollRef and move a window partly left of x = 0. The layout adds a left margin to make the negative region reachable, but the shipped panel overflow:hidden clips the window at its own edge. Scrolling the outer element into the reserved margin reveals blank space instead of the window.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clipping retained on the inner box after reserving an outer scroll margin
- confidence: sure

## A Zone drops its imperative panes when it switches to CSS flow
- where: src/react/presets/zone/ZoneShell.tsx:168 (ZoneShell)
- scenario: Render store-owned panes through renderImperative, then toggle hints.render to 'flow' to switch to a CSS layout. The placement map goes empty and ordinary panes are filtered out, while content-sized panes can only render in an off-screen measurement box. They should stay mounted as in-flow children so the CSS can arrange them and preserve their editor state.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/AbsoluteWrapper.tsx
- size: function
- cause: an empty flow placement map treated as a withheld layout result
- confidence: sure

## A preset's transparent drag source remains keyboard-focusable
- where: src/react/presets/shell/AbsoluteWrapper.tsx:82 (AbsoluteWrapper)
- scenario: Hold a mouse drag over the source's own placed preset container to trigger a live insert preview. The source is transparent but its inputs and buttons still participate in sequential focus and its subtree remains exposed to assistive technology. Pressing Tab can focus a control that has no visible representation, while the equivalent Container preview makes the source inert and hides it from accessibility.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview concealment uses opacity alone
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

<!-- done: 6 findings, files read: 14 -->
