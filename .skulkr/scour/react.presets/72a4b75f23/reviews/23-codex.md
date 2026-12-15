## A flow preset with a pinned child can display the child in the wrong slot
- where: src/react/presets/layout-hooks.ts:29 (usePresetFlowLayout)
- scenario: Render two panels A and B in that JSX order in a flow Zone with flex layout, giving B pinned={0}. The store holds B at slot zero, but with no sort, order, reorder, or raise option the hook supplies no CSS order and the browser still displays A first.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: pins omitted from flow order activation
- confidence: sure

## Moving an unrelated child makes previously raised flow panes jump slots
- where: src/react/presets/layout-hooks.ts:47 (usePresetFlowLayout)
- scenario: A flow Zone with raise: 'focus' displays A, B, C. Focus A, so the store order is B, C, A but the visual slots remain A, B, C. Move C to another Zone. The move clears the entire saved slot order and the remaining panes flip to B, A even though only C left.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: membership changes discard every saved slot
- confidence: sure

## Reordering one flow pane also moves an unrelated raised pane
- where: src/react/presets/layout-hooks.ts:40 (usePresetFlowLayout)
- scenario: In a flow Zone with raise: 'focus', start with A, B, C, D and focus A. The slots stay A, B, C, D while the store becomes B, C, D, A. Reorder C ahead of B with store.reorderInParent(C, 0). The preset discards all slot history and displays C, B, D, A, moving A as a side effect of reordering C.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: a reorder resets layout slots to paint order
- confidence: sure

## A recursive flow Panel can reject every incoming drop through an inactive grid cell lookup
- where: src/react/presets/drop-bag.ts:23 (dropBag)
- scenario: Give an acceptsDrops Panel a registered grid strategy, hints={{render: 'flow'}}, and config.drop with cell: true and fit: 'refuse'. Drag a pane in from another parent. The bag still supplies cellAt even though the Panel lays out its children with CSS. The host cannot return a grid cell in flow mode, so the cell-required branch rejects the drop instead of resolving a CSS insertion.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: cell lookup forwarded in flow mode
- confidence: sure

## Removing a Panel's container prop throws if it still holds an imperative child
- where: src/react/presets/panel/Panel.tsx:138 (Panel)
- scenario: Promote a Panel with the container prop, move another node into it using its drop target, then remove the container prop while keeping the Panel mounted. The moved node was never a JSX child that could unmount with the prop change. The layout effect calls removeContainer on the occupied Panel, which throws container-not-empty and can tear down the React subtree through the error boundary. The preset needs an occupied-container transition that retains the children, or a contract that prevents requesting this demotion while occupied.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: prop removal assumes the child order is empty
- confidence: sure

## Adding a sort key to a mounted flow pane changes store order only
- where: src/react/presets/layout-hooks.ts:32 (usePresetFlowLayout)
- scenario: Mount a CSS flex Zone with A then B and neither pane declaring order. Later give only B order={0}. The child registry reports the new key and reconciliation puts B first in childOrder, but node.order still has its registration-time value. The flow layout hook sees no order key on the store records and leaves CSS displaying A first.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: flow order activation reads registration-time keys
- confidence: sure

## Flow drop hit-testing can follow the former strategy axis instead of the CSS row
- where: src/react/presets/shell/PresetShell.tsx:85 (PresetShell)
- scenario: Switch a vertical strip Zone with config.axis='y' to hints.render='flow' and render its panes in a horizontal flex row. The preset still supplies axis='y' to the drop hook. The hook gives it priority over the measured row, so moving the pointer left or right across equally tall panes does not select the horizontal insertion seam. The README's flow contract leaves the axis to CSS.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strategy axis forwarded in flow mode
- confidence: sure

## The first controlled placement commit cannot delete keys already in the store
- where: src/react/presets/reconcile.ts:57 (usePresetReconciler)
- scenario: Zoom a desktop Panel while it is uncontrolled, then attach onPlacementChange without a placement prop and feed each callback bag back as documented. Click Zoom again to restore. The desktop proposal removes zoomRecord and the synthetic size, and the callback omits both. This is the first declared placement bag, so there are no prior prop keys to clear. Reconciliation merge-patches the bag and leaves the stored zoomRecord and zoomed size in place.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: deletion tracking starts from prior props instead of the callback's store baseline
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

<!-- done: 8 findings, files read: 14 -->
