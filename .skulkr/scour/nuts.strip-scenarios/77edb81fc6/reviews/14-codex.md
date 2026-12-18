## Blender's main area keeps a two-header minimum after the right column has only one editor
- where: src/nuts/strip-scenarios/presets/blender.ts:85 (BLENDER_PRESETS)
- scenario: In Blender Layout Workspace, bury the Outliner by dragging its seam past its 26px floor, then drag the Timeline's upper seam upward. The main area stops shrinking at 54px because its preset floor still reserves two headers and their gap. The remaining Properties editor and 3D Viewport are side by side and need only one 26px header of vertical space.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: design
- cause: fixed ancestor minimum for a mutable child layout
- confidence: sure

## Blender's workspace seam can destroy a subdivided column as if it were one area
- where: src/nuts/strip-scenarios/presets/blender.ts:94 (BLENDER_PRESETS)
- scenario: In Blender Layout Workspace, drag the vertical divider right until the right column reaches its 29px floor, then push more than 24px farther and release. The outer strip can bury the entire bl-right group, cascading through both the Outliner and Properties. While it contains two areas, it should refuse the merge, as the recursive Blender preset does for a subdivided neighbor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing destroy lock on the subdivided column
- confidence: sure

## Files read

src/nuts/strip-scenarios/helpers.ts
src/nuts/strip-scenarios/index.ts
src/nuts/strip-scenarios/pathological.ts
src/nuts/strip-scenarios/presets/acme.ts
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

<!-- done: 2 findings, files read: 15 -->
