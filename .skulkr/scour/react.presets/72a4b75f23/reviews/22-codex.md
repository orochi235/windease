## Moving an unrelated child makes a raised flow pane jump to its paint-order slot
- where: src/react/presets/layout-hooks.ts:47 (usePresetFlowLayout)
- scenario: In a CSS flex zone with `raise: 'click'` and panes A, B, C, click A. Its paint rank rises while its CSS slot remains first. Now move C, a store-managed pane rendered by the zone, out through another drop target. The `node.moved` handler discards the saved slots, so B jumps ahead of A even though neither pane was moved. Removing C should preserve the surviving panes' slot order while A remains above B.
- evidence: read
- severity: medium
- size: function
- cause: membership changes discard the entire slot order
- confidence: sure

## Adding an order prop to mounted flow children changes store order but leaves CSS order unchanged
- where: src/react/presets/layout-hooks.ts:31 (usePresetFlowLayout)
- scenario: Mount an ordinary flex Zone in flow mode with panels A then B and no order props. Later set B's `order={-1}` without changing the JSX sequence. The child registry reports the new order and sibling reconciliation moves B first in the store. The registered nodes still have no `order` because the preset only passes that field to the creation factory, so this hook never publishes CSS order and A remains visually first.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: flow ordering checks creation-time node fields instead of current declarations
- confidence: sure

## Removing a Panel's container prop throws if a dropped child remains inside
- where: src/react/presets/panel/Panel.tsx:138 (Panel)
- scenario: Open a Panel as an acceptsDrops container. Drop a store-managed pane into it, then turn off the Panel's container prop while keeping the Panel mounted. There are no JSX children to unmount in that commit, but the dropped node still belongs to the Panel. Reconciliation calls `removeContainer`, which throws `container-not-empty` during the layout effect. The declaration needs an explicit way to refuse or defer demotion while the container still owns children.
- evidence: read
- severity: medium
- size: design
- cause: demotion assumes removing JSX children empties the store container
- confidence: sure

## A recursive Panel switched to flow rejects incoming drops when its grid required a cell
- where: src/react/presets/drop-bag.ts:23 (dropBag)
- scenario: Give an acceptsDrops Panel a grid container with `drop: { cell: true, fit: 'refuse' }` and switch its `hints.render` to `'flow'`, retaining the grid config for switching back. PanelShell still supplies a layout and dropBag forwards its cell resolver even in flow. The resolver always returns undefined in flow, so the drop hook rejects every incoming pane before testing the CSS slots. A Zone with the same explicit flow declaration omits the resolver and continues to accept CSS insertion drops.
- evidence: read
- severity: medium
- size: line
- cause: cell resolver forwarded without a placed-mode check
- confidence: sure

## Live drop preview makes undrawn slots valid split targets
- where: src/react/presets/zone/ZoneShell.tsx:249 (ZoneShell)
- scenario: In a placed, split-enabled Zone without `renderImperative`, register and show a store-only child. It occupies a slot but has no element. Drag into that gap and the DOM-based hit-test sees no pane to split, so it starts an insert preview. The next sample reads base layout because the shell marks the preview active. That layout contains the undrawn child's placement, and the hit-test adds it from store membership even though the DOM harvest omitted it. A pointer in its split band can now target the invisible node. PanelShell also forwards its unfiltered base layout even though it already filters undrawn nodes for focus geometry.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx
- size: function
- cause: preview hit-testing reads strategy placements beyond rendered chrome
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
