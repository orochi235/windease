## Dragging a pinned Firefox tab into the ordinary tabs breaks the leading pinned block
- where: src/nuts/strip-scenarios/presets/firefox.ts:54 (FIREFOX_PRESETS)
- scenario: In the 100-tab story, drag Pinned 1 beyond the first few ordinary tabs. It can take a later child-order slot while retaining its sticky flag. The other pinned tabs now lead, while the moved tab has a later natural slot and only joins the leading sticky block once scrolled far enough. A pinned tab should remain within the leading pinned block.
- evidence: read
- severity: medium
- size: line
- cause: unrestricted reorder for sticky pinned children
- confidence: sure

## Merging Blender areas leaves an empty strip instead of expanding the survivor
- where: src/nuts/strip-scenarios/presets/blender.ts:86 (BLENDER_PRESETS)
- scenario: Drag the Outliner/Properties seam upward past the Outliner's 26px floor and release. The resize stores the height of both panes, and Properties keeps its stored height after the Outliner is removed. The 26px floor and the 2px gap become 28px of unused column instead of going to Properties. Burying the Timeline likewise leaves unused space between the main area and the status bar.
- evidence: read
- severity: medium
- size: design
- cause: nested destroy seam retains the survivor's stored size
- confidence: sure

## Scrolled Firefox tabs show through the pinned tabs
- where: src/nuts/strip-scenarios/presets/firefox.ts:35 (FIREFOX_CSS)
- scenario: Scroll the 100-tab strip until an ordinary tab's icon or label passes under an unselected pinned tab. The pinned tab has a transparent background, and the opaque backing selector requires its button to be a direct child of the positioned node. Container inserts a MeasuredContent div even without measurement, and display: contents does not remove that DOM level. The ordinary content shows through the pinned tab instead of passing behind an opaque backing.
- evidence: read
- severity: low
- size: line
- cause: direct-child selector misses the pinned button
- confidence: sure

## Dragging the VS Code panel divider up can hide the editor
- where: src/nuts/strip-scenarios/presets/vscode.ts:65 (VSCODE_PRESETS)
- scenario: In the narrow workbench, drag the divider between Editor and Panel upward until the editor reaches its 70px floor, then continue past the bury threshold and release. The editor is hidden and the panel occupies the center column alone. The panel is the collapsible region here, and the editor should stop at its floor. The wider workbench already gives its editor `lock.hide`.
- evidence: read
- severity: medium
- size: line
- cause: missing hide lock on the nested editor
- confidence: sure

## The tmux even-horizontal fixture gives its last pane nearly five times the width of its neighbors
- where: src/nuts/strip-scenarios/presets/tmux.ts:52 (TMUX_PRESETS)
- scenario: Open the 40-pane preset at its 1366px width. After 39 borders of 8px there are 1054px for panes. Rounding each 26.35px share to 24px leaves a 94px remainder, all of which the documented step rule puts into the last pane. The first 39 panes are 24px and the last is 118px. An even-horizontal sample should distribute widths as evenly as the character grid allows, or use a viewport where the deliberate last-pane remainder is small.
- evidence: read
- severity: low
- size: design
- cause: fixture dimensions accumulate nearly twelve cells of rounding drift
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

<!-- done: 5 findings, files read: 15 -->
