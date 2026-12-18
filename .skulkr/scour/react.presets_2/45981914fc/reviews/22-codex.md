## Cross-zone split preview uses the destination pane's layer for a different pane's rectangle
- where: src/react/presets/shell/SplitPreview.tsx:17 (presetSplitShade)
- scenario: Drag a JSX-owned panel from one placed Zone to the edge of a child in another placed Zone. The trial layout contains the incoming panel, but the destination's rendered placements omit it because its JSX still lives in the source. The shade is attached to the destination child and borrows its CSS depth, while its box comes from the incoming panel. A third overlapping pane whose depth falls between the trial panes can cover the shade or be covered by it incorrectly.
- evidence: read
- severity: low
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: inconsistent placement maps for shade geometry and paint
- confidence: likely

## Flow keyboard reorder policy keeps the old shell element after a wrapper change
- where: src/react/presets/shell/PresetShell.tsx:91 (PresetShell)
- scenario: Render a flow Zone with JSX panels and default sorting under a custom parent LayoutScope. Switch the parent scope from flow to placed and give the zone a rect. The AbsoluteWrapper branch replaces the shell's DOM element, while the zone's own flow mode, policy and ref object stay the same. The registration still points at the disconnected element, so focus navigation falls back to permitting sibling reorder. JSX reconciliation can then restore the old order after the keyboard move.
- evidence: read
- severity: low
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: element registration depends on ref identity
- confidence: sure

## Content sizing adds a block box to imperative CSS-flow chrome
- where: src/react/presets/shell/imperative-children.tsx:95 (useImperativeChildren)
- scenario: Render an imperative child carrying `hints.sizing: { h: 'content' }` in a CSS-flow Zone, for example after moving it out of a placed Zone. The hook passes the layout's observer callback even though the flow host has no strategy consuming the measurement. MeasuredContent treats the callback as an active observer and renders a block box where chrome without the sizing hint gets display: contents. Inline chrome can consequently gain a line break or change baseline in flow even though the hint has no layout consumer there.
- evidence: read
- severity: low
- fix: src/react/presets/shell/imperative-children.tsx
- size: line
- cause: natural-size observation enabled in flow mode
- confidence: sure

## Files read
src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
