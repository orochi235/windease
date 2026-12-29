## Flattening a share-sized Blender split moves its outer seam
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:67 (flatten)
- scenario: In blender-layout-workspace, merge away 3D Viewport so the Outliner and Properties column is promoted into the root. The old main slot is 464.4px high and contains a 2px internal gap. Flattening gives its children shares totaling the original slot's full weight even though their gap now comes out of the root's share budget. The Timeline shrinks from 96px to about 95.66px. The two promoted panes plus their gap should occupy the original slot so the Timeline seam stays put.
- evidence: read
- severity: low
- fix:
- size: function
- cause: promoted shares do not account for the gap moving into the parent
- confidence: sure

## Flattening a Blender split with a fixed child shrinks the Timeline
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:76 (flatten)
- scenario: In blender-layout-workspace, store an Outliner height of 200px with patchPlacement, leaving the main slot and Timeline proportional, then merge away 3D Viewport. Before the merge the main slot is 464.4px and the Timeline is 96px. After the merge the Outliner's 200px is subtracted from the root budget, but Properties inherits all of the main slot's old share weight. The Timeline shrinks to about 61.4px. The fixed Outliner should consume space from the old main slot and leave the Timeline at 96px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: promoted pixels reduce the parent budget without reducing the share weight passed to the flexible child
- confidence: sure

## Flattening a fixed Blender split makes an editor shorter than its header
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:85 (flatten)
- scenario: In blender-layout-workspace, store a 56px height on bl-main with patchPlacement and merge away 3D Viewport. In the nested column the Outliner and Properties get 26px and 28px because the Outliner's 26px floor binds. Flattening stores about 23.36px and 30.64px as explicit heights. Strip honors an explicit size below its floor, so the Outliner's header is clipped even though both editors fit at their minimums.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw share weights converted to explicit heights without resolving floors
- confidence: sure

## Promoting an internally zoomed Blender split discards its zoom
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:51 (settleSlot)
- scenario: Load blender-layout-workspace, zoom bl-outliner in bl-right with updateContainerConfig, and remove bl-viewport while following merges. bl-right is promoted into the root and immediately flattened because the guard checks only the root's zoom target. Removing bl-right drops the config that keeps Properties withheld, so it reappears before the zoom is cleared. The promoted split should stay intact until that zoom ends.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flatten guard checks the parent zoom only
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

<!-- done: 4 findings, files read: 16 -->
