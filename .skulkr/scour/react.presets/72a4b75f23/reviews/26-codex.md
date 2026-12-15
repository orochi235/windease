## Raised flow panes can disappear from their intended reorder position
- where: src/react/presets/layout-hooks.ts:71 (usePresetFlowLayout)
- scenario: A CSS flow zone starts with A, B, C, D. Focusing A raises it to the end of store order while its CSS slot remains first. Calling `store.reorderInParent(B, 3)` moves B to the end of store order. The hook anchors B after A, whose saved CSS slot is first, so the CSS order stays A, B, C, D. B should move after C and D while the unrelated focus raise leaves A first.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: paint-order neighbor used as a visual anchor
- confidence: sure

## A flow zone retains IDs of closed panes after its first raise
- where: src/react/presets/layout-hooks.ts:86 (usePresetFlowLayout)
- scenario: Keep a CSS flow dock with `raise: 'focus'` mounted, focus a pane to initialize the saved slot order, then repeatedly drag in a pane with a new ID and close it through `store.unregisterNode`. Arrivals append to the saved order, but unregister emits `node.unregistered`, which this hook never handles. The array grows with every closed pane even when only two panes remain live. A pane registered later with a recycled ID can also inherit the old pane's slot.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: saved flow order pruned only on move
- confidence: sure

## A stable Zone sort ignores newly registered imperative children
- where: src/react/presets/shell/PresetShell.tsx:215 (PresetShell)
- scenario: Mount a Zone with JSX children, `renderImperative`, and a stable custom sort that alphabetizes the full list of IDs passed as its second argument. Register and show an imperative pane whose ID sorts before the JSX panes. The Zone rerenders but the sort guard sees identical JSX entries and skips reconciliation, so the new pane stays at its registration position. The documented sort input includes imperative children, so their arrival should reach the callback.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: sort cache ignores store membership
- confidence: sure

## A placed Zone reports its undrawn imperative panes as having unknown placement
- where: src/react/presets/zone/ZoneShell.tsx:151 (ZoneShell)
- scenario: Register and show a focusable pane in a placed Zone with room for it and omit `renderImperative`. The pane intentionally takes a strategy slot and has no DOM. The Zone removes its rectangle from published geometry but leaves it out of the geometry's unplaced list, so `useGeometrySource().isPlaced(id)` returns undefined. A placed recursive Panel with an undrawn child returns false. The Zone knows the pane has no rendered placement and should publish that information too.
- evidence: read
- severity: low
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: geometry filtering drops rects without recording their absence
- confidence: sure

## A controlled Panel cannot restore a window zoomed before control was enabled
- where: src/react/presets/reconcile.ts:70 (usePresetReconciler)
- scenario: Zoom an uncontrolled Panel in a desktop Zone, then enable `onPlacementChange` with an initially empty placement bag and pass each returned bag straight back as `placement`. The restore gesture omits the size and zoom record that it would delete, but the reconciler deletes only keys from the previous prop. The zoomed store size and zoom record survive, so the window stays zoomed even though the host accepted the complete callback result.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts, src/react/presets/reconcile.ts, src/react/presets/panel/Panel.tsx
- size: function
- cause: callback deletions inferred only from prior prop keys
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

<!-- done: 5 findings, files read: 15 -->
