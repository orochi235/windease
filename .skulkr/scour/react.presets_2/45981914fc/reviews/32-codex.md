## A placed Zone hides a moved JSX pane contrary to the documented fallback
- where: src/react/presets/shell/PresetShell.tsx:150 (PresetShell)
- scenario: Move a JSX-declared Panel from a strip Zone to another container, leaving the source JSX mounted as described in README.md:1773. The source still owns the component and the destination cannot draw it. The source sets movedAway and hides the box, so the pane disappears entirely. The README says it continues rendering in the source without a placement rect.
- evidence: read
- severity: medium
- fix: README.md
- size: line
- cause: the documented source fallback differs from the shell's concealment rule
- confidence: sure

## A split shade can paint below a control that is behind the incoming pane
- where: src/react/presets/shell/SplitPreview.tsx:92 (presetPlacedPaint)
- scenario: A custom layout draws the target at depth 1.1 and an overlapping control at 1.2. A cross-Zone live split places the undrawn incoming pane at 1.4. All three round to 1. The pane gets CSS depth 1 and the control gets 2, but paneDepth(1.4) returns 1 because it scans only pane depths. The shade consequently paints under the control even though the incoming pane is above it in strategy depth.
- evidence: read
- severity: low
- fix:
- size: function
- cause: split shade depth lookup skips control layers
- confidence: sure

## A render during a throttle window can undo an order the Zone should preserve
- where: src/react/presets/sibling-order.ts:101 (useSiblingOrder)
- scenario: With notifyMs throttling, mount a Zone declaring A then B with no sort prop and no reorder config. In one callback enable config.reorder through updateContainerConfig, reorder B before A, and update React state that rerenders the Zone before publication. The layout effect sees B,A in truth but reads the stale published config through userArranged, so it writes A,B back. Once the config publishes, reconciliation preserves the already reverted order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a truth write uses the published reorder policy
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 7 -->
