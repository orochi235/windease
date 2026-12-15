## Adding the first order prop to a mounted flow pane changes store order but leaves it in its old CSS slot
- where: src/react/presets/layout-hooks.ts:30 (usePresetFlowLayout)
- scenario: Mount a flex flow Zone with panels A and B in that JSX order and no order props. Later give B `order={0}` and A `order={1}` without changing the JSX order. PresetShell reconciles the registry reports to B, A, but the nodes still carry their creation-time order fields, so the hook produces no CSS order and the display stays A, B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: flow management uses creation-time order instead of live declarations
- confidence: sure

## A numeric pin can hold the first store slot while its flow pane stays in the second CSS slot
- where: src/react/presets/layout-hooks.ts:30 (usePresetFlowLayout)
- scenario: Render a CSS grid flow Zone with panels A and B in that JSX order, and give B `pinned={0}`. The store places B first, but pinning alone does not turn on CSS order, so B is still displayed after A.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: pinned children omitted from flow-order activation
- confidence: sure

## Moving a child into or out of a flow container makes earlier raises rearrange unrelated panes
- where: src/react/presets/layout-hooks.ts:47 (usePresetFlowLayout)
- scenario: A flow Zone with `raise: 'focus'` displays A, B, C. Focus A, making the store order B, C, A while CSS keeps A, B, C. Move C to another container. The move clears the saved visual order, so A and B swap CSS slots even though neither moved or was explicitly reordered.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: a membership change discards the entire pre-raise order
- confidence: sure

## A recursive Panel throws when its container prop is removed after it has accepted a dropped pane
- where: src/react/presets/panel/Panel.tsx:138 (Panel)
- scenario: Mount a Panel with a container and `acceptsDrops`, move a store-owned node into it, then turn off the tray by omitting `container`. The child can outlive the JSX change, and `removeContainer` throws `container-not-empty` from the layout effect, tearing down the React subtree. The binding needs a defined demotion path while the capability has live children.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: demotion assumes that removing a prop empties the store child list
- confidence: sure

## A drop accepted by a recursive Panel can put a store-owned pane in an invisible slot
- where: src/react/presets/panel/PanelShell.tsx:60 (PanelShell)
- scenario: Give a recursive Panel a registered strip strategy and `acceptsDrops`. Drag a store-owned pane from a Zone using `renderImperative` into the Panel. The newly committed membership gives it a strategy slot, but PanelShell renders only its declared JSX and explicitly removes the arriving pane from focus geometry. The pane disappears from the source and takes up space without appearing in the target.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: design
- cause: drop registration admits arrivals the host cannot render
- confidence: sure

## Panel promotion changes the store before rejecting an invalid placement prop
- where: src/react/presets/panel/Panel.tsx:105 (Panel)
- scenario: Promote a mounted Panel and include `placement={{ pinned: 0 }}` in the same update. The bag is accepted by the prop type but the preset explicitly rejects the reserved key. The insertion-phase preparation has already added the container and can wake waiting children before the layout-phase reconcile rejects the bag. Subscribers can observe the promotion and child registrations from the failed update.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: insertion-phase promotion bypasses the placement validation
- confidence: sure

## A plain flow Zone undoes the keyboard reorder advertised for flow layouts
- where: src/react/presets/shell/PresetShell.tsx:194 (PresetShell)
- scenario: Use the README CSS flow Zone pattern inside a focus host, with panels A and B and no `reorder`, `raise`, or custom sort. A Shift-arrow move within the Zone changes the store order. The shell subscribes to the changed container, runs its default JSX-order reconcile on the next commit, and restores A, B. The keyboard gesture therefore fails to persist unless the host adds an order-ownership option.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts, README.md
- size: design
- cause: the binding recognizes pointer reorder configuration but uses JSX authority for the documented default keyboard path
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
