## Flattening a Blender split discards the active zoom
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:37 (settleSplit)
- scenario: In the Blender Layout workspace, select Main in the Zoomed control, then use its still-visible horizontal seam to merge away the 3D Viewport. The first unsplit transfers the root's zoom from bl-main to bl-right. Flatten then unregisters bl-right, leaving the root's zoom pointing at a missing child. The top bar, timeline and status bar return even though the editors that inherited the zoomed area should still occupy the zoomed view.
- evidence: read
- severity: medium
- size: function
- cause: flattening removes the renamed zoom target
- confidence: sure

## Acme's resize handles hide their keyboard focus outline
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: Open Acme and Tab to the divider beside mkfile. The separator receives focus and accepts the resize keys, but the inset clip on the hit element also clips the story's focus-visible outline, which is drawn outside that element. The user cannot see which divider will move.
- evidence: read
- severity: low
- size: line
- cause: pointer hit-area clipping also clips the focus indicator
- confidence: sure

## The 40-pane tmux demo never marks a zoomed window in its status line
- where: src/nuts/strip-scenarios/presets/tmux.ts:10 (TMUX_CSS)
- scenario: Open tmux even-horizontal and choose any pane in the Zoomed control. The pane fills the terminal and the frame gains data-xs-zoomed, but the status text stays identical. The tmux preset's documented Z indicator should appear while zoomed and disappear on unzoom, as it does in the three-pane demo.
- evidence: read
- severity: low
- size: line
- cause: static status text lacks a zoomed state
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

<!-- done: 3 findings, files read: 16 -->
