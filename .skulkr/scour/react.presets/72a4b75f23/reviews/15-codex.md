## A locked leaf cannot be promoted while keeping its arrange lock
- where: src/react/presets/panel/Panel.tsx:105 (Panel prepareContainer)
- scenario: Mount a Panel with lock={{ arrange: true }} and no container. Later give it a grid container and a nested Panel while keeping the lock. The promotion returns before ensureContainer, and the nested Panel keeps waiting for a container that never appears. Mounting the same props together creates the locked grid and its child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Container creation depends on whether the declarative lock was already applied.
- confidence: sure

## Flow presets turn a focus raise into a change of visual slot order
- where: src/react/presets/layout-hooks.ts:25 (usePresetFlowOrder)
- scenario: Give a CSS-grid flow Zone two panes and config={{ raise: 'focus' }}. Focus the first pane. The store moves it to the end to raise its paint depth, and the hook copies that rank into CSS order, moving the focused pane into the other grid cell. Container's flow renderer preserves slot order across raises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: One store rank drives both flow slots and raise order.
- confidence: sure

## Flow zones ignore explicit child sort keys in the rendered order
- where: src/react/presets/layout-hooks.ts:25 (usePresetFlowOrder)
- scenario: Render two Panels in a CSS flex Zone with hints={{ render: 'flow' }} and give the first Panel order={2} and the second order={1}. Sibling reconciliation puts the second child first in childOrder, but the shell gets no CSS order map without a reorder or raise config, so the first child stays first visually.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Flow ordering only projects store order when gestures manage it.
- confidence: sure

## Placed grid presets hit-test insertion in the old DOM order after a reorder
- where: src/react/presets/shell/PresetShell.tsx:82 (PresetShell)
- scenario: Render imperative panes A, B, C in a one-column grid Zone, then reorder the store to B, C, A. ZoneShell retains DOM order A, B, C while applying the new rects. Drag a fourth pane in between the B and C midpoints. The shared midpoint scan sees A first, stops at A's midpoint, and resolves the seam before A instead of the seam before C.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: Placed drop geometry uses DOM enumeration even when placement order has changed.
- confidence: sure

## Removing a Panel's container prop throws when store-owned children remain
- where: src/react/presets/panel/Panel.tsx:136 (Panel)
- scenario: Promote a Panel and add a store-owned child to its container through registerNode or a drop. Later clear the optional container prop. The layout effect calls removeContainer, which throws container-not-empty and can take down the React subtree. The binding needs defined behavior for existing children when the host withdraws its container declaration.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Demotion checks declaration and lock state but assumes the store has no children.
- confidence: sure

## The README child-order example mounts a Zone that throws
- where: src/react/presets/zone/Zone.tsx:87 (Zone validateStrategy)
- scenario: Use the README's “Who owns child order” example with a valid zoneId and workspaces. The shown Zone sets sort={preserveStoreOrder} without a strategyId or a flow hint, so its factory throws before any Panels mount.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: The example omits the layout declaration required by Zone.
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
