## Flow raises retain IDs of unregistered panes
- where: src/react/presets/layout-hooks.ts:66 (usePresetFlowLayout)
- scenario: In a long-lived flow zone with raise and reordering enabled, raise a pane, then repeatedly open a new pane, reorder it and close it. Each reorder adds the new ID to the held visual order, and unregistering never removes it. Closed IDs accumulate in memory and continue to be scanned when arranging the live panes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held order handles moves but omits unregisters
- confidence: sure

## Dropping before a raised pane can leave the dragged pane in its original CSS slot
- where: src/react/presets/layout-hooks.ts:61 (usePresetFlowLayout)
- scenario: A flow zone has panes A, B, C and enables both reordering and raising. Raise A so store order is B, C, A while CSS slots remain A, B, C. Drag C to the seam before A. The drop maps that seam to the store index C already occupies. The store emits no reorder event, so C stays last visually instead of moving first.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: visual reorder depends on a change to paint order
- confidence: sure

## Zone sort ignores changes to the eligible children and the store membership
- where: src/react/presets/shell/PresetShell.tsx:213 (PresetShell)
- scenario: Give a Zone a stable sort callback that reverses observed children A and B. Mount A pinned to slot 0, then set its pinned prop to false. The callback should now receive both children and put B first. Because JSX IDs and order props are unchanged, the effect returns before recomputing. The same cache skips the callback when an imperative child arrives, even though the callback's documented second argument includes that child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached sort inputs omit pin eligibility and store membership
- confidence: sure

## Demoting a panel throws if it still owns a pane dropped into it
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Promote a Panel to an accepting container with renderImperative, drop a store-owned pane into it, then remove the container prop. The layout effect calls removeContainer on the populated panel and throws container-not-empty, which can tear down the React subtree through an error boundary. Keep the capability while it still hosts children or provide an explicit way to demote while relocating them.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: declarative demotion assumes all children unmounted with JSX
- confidence: sure

## CSS flow drop hit-testing can use the inactive strategy's axis
- where: src/react/presets/shell/PresetShell.tsx:96 (PresetShell)
- scenario: Switch a vertical strip Zone to hints.render 'flow', keep its strip config, and give it a horizontal flex row. Moving the pointer from left to right across a pane at a fixed height should cross its insertion midpoint. The preset still supplies axis 'y' from the strip config, overriding CSS inference, so both positions can resolve to the same side.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strategy axis forwarded while CSS owns placement
- confidence: sure

## Children waiting for a locked panel's promotion render before they exist in the store
- where: src/react/presets/shell/PresetShell.tsx:160 (PresetShell)
- scenario: With a Panel arrange-locked, add its container prop and a child Panel with an input. Registration intentionally waits for unlock, but the child shell has never been registered, so an absent lifecycle does not conceal it. Its input renders and can take focus in the meantime even though the pane has no store record. Keep its chrome concealed until the pending parent can register it.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: missing record is concealed only after first registration
- confidence: sure

## Zone geometry leaves undrawn nodes' placement status unknown
- where: src/react/presets/zone/ZoneShell.tsx:152 (ZoneShell)
- scenario: Register and show a store-owned pane in a placed Zone without renderImperative. The strategy can assign it a slot, but there is no DOM and the zone filters its rect out. The geometry source then returns undefined from isPlaced for the pane, whereas the same case under a recursive Panel returns false. Navigation uses false to reject an entire undrawn subtree and can interpret undefined as an unmeasured ancestor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: filtering placements omits corresponding unplaced status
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
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 7 findings, files read: 15 -->
