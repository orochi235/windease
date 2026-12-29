## Dropping a Photoshop tab between dock groups strands it outside any tab strip
- where: src/react/stories/ExoticDesktop.stories.tsx:282 (chrome.dock)
- scenario: Drag Layers from its tab strip onto the 2px gap between the two Photoshop dock stacks. The dock's own Container covers the gap and registers as an accepting drop target. The drop can insert Layers as a direct child of the dock strip, where the story renders it as a TabPage with no matching tab or drag handle. A drop between groups should preserve the original tab or dock it into a group.
- evidence: read
- severity: medium
- fix: src/nuts/overlap-scenarios/presets/photoshop.ts
- size: line
- cause: the layout-only dock accepts direct drops
- confidence: likely

## Grid story instructions give the wrong drag target for Grafana
- where: src/react/stories/ExoticGrid.stories.tsx:257 (Presets)
- scenario: Follow the story's instructions and start a drag from the body of Grafana's CPU Busy tile. Grafana configures reorder as 'handle' and Tile puts the handle marker only on the title, so the drag never starts. The instructions should identify the title as the drag target for handle-only presets.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one drag instruction covers two activation modes
- confidence: sure

## Pack fill percentage changes when the same packed block is translated
- where: src/react/stories/ExoticPack.stories.tsx:90 (Scenarios)
- scenario: In the centered Pinterest preset, set the width control to 1250px and then 1260px. Both widths fit the same five 236px columns and four 16px gaps, and the 1200px module fits inside both. The blocks keep the same sizes and relative positions and shift right by 5px, but the fill denominator grows because it uses the greatest right edge measured from x=0. Fill of the occupied bounds should stay the same when those bounds are translated.
- evidence: read
- severity: low
- fix:
- size: function
- cause: packed bounds assume a zero origin
- confidence: sure

## Moving a focused tree tab to another stack drops keyboard focus
- where: src/react/stories/ExoticTrees.stories.tsx:114 (TabStrip)
- scenario: In Sway Workspace, focus a tab in one stack, then drag that tab into a different stack. The focused button unmounts from the source strip and a different button mounts in the destination strip. Focus falls back to the document, so the next arrow press no longer navigates tabs. The story should hand focus to a surviving or moved tab when the focused button disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tabs have focus handling for navigation only
- confidence: likely

## Keyboard activation of Restore Then Split loses focus
- where: src/react/stories/Floating.stories.tsx:283 (FloatingZone)
- scenario: Tab to Restore from a snapshot and split the legend and press Enter. The state change swaps the Provider key, removes the focused button, and mounts a disabled replacement. Focus falls back to the document instead of continuing from the action or moving to the new split.
- evidence: read
- severity: low
- fix:
- size: function
- cause: store replacement remounts the focused control without a handoff
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 5 findings, files read: 7 -->
