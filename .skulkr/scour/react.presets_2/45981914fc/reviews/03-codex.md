## Flow presets ignore the documented drop-axis override
- where: src/react/presets/shell/PresetShell.tsx:95 (PresetShell)
- scenario: Set `config={{ axis: 'y' }}` on a drop-enabled flow Zone whose children sit in one horizontal row → the shell drops the axis before calling the hit-test, so insertion follows the panes' horizontal midpoints despite the explicit vertical override documented in README.
- evidence: read
- severity: medium
- size: line
- cause: axis forwarding gated on strategy placement
- confidence: sure

## Drop hit-testing misses the raised depth of a framed flow pane
- where: src/react/presets/shell/PresetShell.tsx:301 (PresetShell)
- scenario: In a flow Zone with overlapping child Zones and `raise: 'click'`, fit one child and raise it, then hover the overlap with stacking or splitting enabled → the fitted frame paints above its sibling, but the drop hit-test reads the inner `data-node` element's z-index. The flow placement wrapper does not have `data-placement-box`, so the hit-test never sees the frame's rank and can pick the pane underneath.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: paint depth and drop geometry use different elements
- confidence: sure

## Measuring a nested preset breaks the CSS layout of its flow children
- where: src/react/presets/shell/PresetShell.tsx:352 (PresetShell)
- scenario: Place a nested flow Zone with `hints={{ render: 'flow', sizing: { h: 'content' } }}` inside a strategy-backed Zone. Give the inner Zone a two-column CSS grid and two Panels → the parent observer activates a real `MeasuredContent` div between the grid and its panes. The measurement div becomes the only grid item and its panes stack within it instead of taking the two columns.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: design
- cause: measurement inserts a box between a flow container and its items
- confidence: sure

## Fitting a Zone drops its authored grid placement
- where: src/react/presets/zone/ZoneShell.tsx:193 (ZoneShell)
- scenario: Give a Zone in a CSS grid `style={{ gridColumn: '2', gridRow: '1' }}`, then enable `fit="contain"` with a designed viewport → the new in-flow frame is auto-placed because the grid placement remains on the absolute inner box. The Zone fits the wrong grid cell.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: authored parent-layout properties stay on the out-of-flow box
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 4 findings, files read: 6 -->
