## Offscreen probes rewrap panes wider than the viewport and can prevent them from returning
- where: src/react/measure.tsx:101 (unplacedMeasureStyle)
- scenario: A layout strategy allows a 400px-wide, height-by-content pane to overflow a 300px viewport horizontally and withholds it when its measured height exceeds the available height. Shrink the viewport vertically until the pane is withheld, then restore its height. The probe requests the remembered 400px width but caps it at 300px, so wrapped text reports a taller height and the strategy can keep withholding a pane that fits at its actual width.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: unconditional probe width cap
- confidence: sure

## Measuring one axis changes the cross-axis layout of a flex pane
- where: src/react/measure.tsx:69 (MeasuredContent)
- scenario: A flow container inside a placed pane uses a horizontal flex row with stretch alignment and fills the pane's allotted height. Turn on content sizing for its width only. Its flow children become items in a measurement div whose height is max-content, so they stretch only to the tallest item's natural height instead of filling the unchanged pane height.
- evidence: read
- severity: medium
- fix: src/react/styles.css, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: measured box also becomes the cross-axis layout container
- confidence: sure

## Unrelated publications discard content measurements in a throttled store
- where: src/react/measure.tsx:65 (MeasuredContent)
- scenario: Focus a content-sized pane rendered by a store-driven Container with throttling enabled. Publishing the focus transition creates a fresh frozen lifecycle view even though the node is still visible. The effect tears down the existing observer, clears the host's natural size, and leaves the layout using its fallback until the replacement observer delivers a measurement. The pane's content and measurement binding did not change.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: published FSM view identity used as a binding dependency
- confidence: sure

## A CSS-hidden nested renderer can overwrite a visible pane's focus geometry
- where: src/react/focus/usePublishGeometry.ts:340 (usePublishGeometry)
- scenario: Render a nested container with a fixed viewport in two Container views, leaving one visible and hiding the other under display:none for a responsive layout. The hidden view still has strategy placements, and the display check only gates publication of a root's own rect. If the hidden view publishes last, the visible pane's registry entry contains the hidden view's projected rect, potentially at the document origin. Keyboard navigation then compares that rect even though the matching visible wrapper is in the other view.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: child projection ignores measured visibility
- confidence: sure

## Two visible views of a nested container can disagree about whether a pane is navigable
- where: src/react/focus/usePublishGeometry.ts:298 (usePublishGeometry)
- scenario: Mount two Container views for the same non-root node under one GeometryProvider. Give both fixed viewports and configure a bounded grid so its second pane fits only in the wider view. Mount the narrow view after the wide one. Both views pass the ownership check, so the registry retains the wide view's rect for the second pane alongside the narrow view's unplaced list. useGeometrySource().isPlaced returns false and the visible pane is skipped by keyboard navigation.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: ownership tracks only roots while child rects and exclusions are written independently
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 5 findings, files read: 5 -->
