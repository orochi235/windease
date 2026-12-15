## Content measurement breaks a nested flow zone's flex or grid layout
- where: src/react/presets/shell/PresetShell.tsx:352 (PresetShell)
- scenario: Put a flow Zone styled with `display: flex` inside a placed Zone and give it `hints={{ render: 'flow', sizing: { h: 'content' } }}`. When the parent supplies the natural-size observer, MeasuredContent renders a real block around the title and children. That block becomes the only flex item, so the panes stack inside it and their CSS order no longer controls the flex row. The measurement should preserve the Zone's declared child layout.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: design
- cause: measurement box intercepts the flow formatting context
- confidence: sure

## A store-ordered flow Zone refuses keyboard reordering
- where: src/react/presets/shell/PresetShell.tsx:88 (PresetShell)
- scenario: Render two store-owned focusable panes using `<Zone hints={{ render: 'flow' }} renderImperative={renderPane} style={{ display: 'flex' }} />` inside a FocusProvider. A direct store reorder swaps the panes, as the plain imperative flow test demonstrates, but Shift+Right from the first pane is refused by the geometry registry. The documented exception is for flow presets whose order comes from JSX, and this host has no JSX pane order to restore.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/imperative-children.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: keyboard reorder permission ignores which renderer owns the children
- confidence: sure

## Drops read the inner shell's depth when a fitted flow pane paints at the frame's depth
- where: src/react/presets/shell/PresetShell.tsx:301 (PresetShell)
- scenario: In a flow flex Zone with click-to-raise and stack drops, overlap two fitted child Zones using CSS spacing, then click the earlier child to raise it. The outer frames carry the computed depth, so the earlier child paints on top. The harvested data-node elements are the inner shells, whose computed z-index is still auto. The drop resolver sees equal depths and selects the later child in the overlap, so the operation acts on the pane underneath.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: the painted frame and the measured depth element differ
- confidence: sure

## Fitting a Zone discards its CSS grid and flex item placement
- where: src/react/presets/zone/ZoneShell.tsx:193 (ZoneShell)
- scenario: In a flow grid, give a child Zone `style={{ gridColumn: '2 / span 2' }}`, then add a designed viewport and `fit="contain"`. The fit frame takes the child's grid item slot, but the grid-column style stays on the absolutely positioned inner shell. The frame auto-places in a single cell and fits the viewport against that cell rather than the requested two-column area. The neighboring zoomed scroll-frame path already transfers item styles to the frame.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: authored item styles are retained on the fitted content box
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 4 findings, files read: 6 -->
