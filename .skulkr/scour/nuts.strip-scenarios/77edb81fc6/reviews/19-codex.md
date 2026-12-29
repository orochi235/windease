## Acme dividers lose their keyboard focus indicator
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: Tab to a movable divider in the Acme column, such as the divider below mkfile. The story puts its focus outline outside the affordance hit element, but the preset clips that entire element to an inset rectangle. The focused seam looks the same as the unfocused seam, leaving keyboard users without a visible indication of which divider their arrow keys will move.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hit-target clipping also clips the exterior focus outline
- confidence: sure

## Merging a zoomed Blender split silently exits zoom
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:37 (settleSplit)
- scenario: In the Blender Layout Workspace story, zoom Main using the Zoomed selector, then overshoot its horizontal seam toward 3D Viewport to merge that area away. The first unsplit promotes the right column into Main's slot and hands over its zoom selection. Flatten immediately removes the selected column through a multi-child unsplit, which has no single slot replacement. The root resumes showing the top bar, timeline, and status bar, even though the user was resizing inside the zoomed area. The remaining right column should continue to fill the viewport until the user exits zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-axis flattening removes the active zoom target
- confidence: sure

## Files read

src/nuts/strip-scenarios/helpers.ts
src/nuts/strip-scenarios/index.ts
src/nuts/strip-scenarios/pathological.ts
src/nuts/strip-scenarios/presets/acme.ts
src/nuts/strip-scenarios/presets/blender-merge.ts
src/nuts/strip-scenarios/presets/blender.ts
src/nuts/strip-scenarios/presets/bloomberg.ts
src/nuts/strip-scenarios/presets/emacs.ts
src/nuts/strip-scenarios/presets/firefox.ts
src/nuts/strip-scenarios/presets/index.ts
src/nuts/strip-scenarios/presets/obsidian.ts
src/nuts/strip-scenarios/presets/photoshop.ts
src/nuts/strip-scenarios/presets/slack.ts
src/nuts/strip-scenarios/presets/tmux.ts
src/nuts/strip-scenarios/presets/vscode.ts
src/nuts/strip-scenarios/presets/xcode.ts

<!-- done: 2 findings, files read: 16 -->
