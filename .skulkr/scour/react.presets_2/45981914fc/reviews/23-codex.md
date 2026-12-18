## Moved presets still take their old parent's CSS order and paint depth
- where: src/react/presets/shell/PresetShell.tsx:310 (PresetShell)
- scenario: A hand-hosted flex layout uses LayoutScope to publish flowOrder and flowDepth for its panes. One JSX-owned pane moves to another store parent while its JSX and the scope's last layout remain mounted. The shell discards the old scope's rect and measurement inputs but still gives the pane the old parent's CSS order and z-index, overriding its normal position and paint order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flow styling bypasses the placement scope guard
- confidence: likely

## Cross-zone split shade borrows the incoming pane's geometry but the target pane's layer
- where: src/react/presets/shell/SplitPreview.tsx:19 (presetSplitShade)
- scenario: Drag a panel from one zone over the split edge of a panel declared in a second zone. With the default layout preview, the second zone has a prospective rect for the incoming panel but no local element for it. The shade picks the local target as its paint owner but still uses the incoming panel's prospective rect. If a floating pane sits in front of the incoming slot but behind the target's layer, the shade incorrectly paints over that pane. Shade geometry and paint should both reflect the same preview pane or both use the target fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent source selection for geometry and paint
- confidence: likely

## Preset paint normalization overwrites a control's explicit paint depth
- where: src/react/presets/shell/SplitPreview.tsx:103 (presetAffordances)
- scenario: Use the desktop inner strategy from src/layout/desktop.phase2.test.ts with its icon control at rect.z 0 and paintDepth 10 in a Zone. With an icon placement present, the preset overwrites the control's explicit layer with the layer derived from 0. Another overlapping icon or control with a depth between 0 and 10 can cover it, even though desktop reserves layers above the explicit depth for its foreground windows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit control layer omitted from paint remapping
- confidence: sure

## Reordering JSX panes in normal CSS block flow changes the store but leaves the panes in place
- where: src/react/presets/shell/PresetShell.tsx:310 (PresetShell)
- scenario: Put two Panel siblings in a flow Zone with ordinary block layout, acceptsDrops, and config.reorder enabled. Drag the second panel above the first. The store order changes but the shell implements it with CSS order, which has no effect on a block child. Subsequent drop calculations receive the new store order and use it to sort rects that still follow the original DOM order.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: flow order assumes flex or grid layout
- confidence: sure

## Adding placement to an existing root zone silently discards the prop
- where: src/react/presets/zone/Zone.tsx:138 (Zone reconcile callback)
- scenario: Mount a root Zone without placement, then rerender it with placement={{ size: { w: 240 } }}. The shared reconciler skips placement without membership, while mounting the same JSX with that placement throws root-placement. Both paths should enforce the same membership requirement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: root placement validation runs only in the factory
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 5 findings, files read: 6 -->
