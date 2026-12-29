## Flattening a mixed-size split makes its fixed child consume space from unrelated siblings
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:77 (flatten)
- scenario: Load the Blender Layout preset, set the Outliner to 120px high with `store.patchPlacement` as the existing fixed-child test does, and merge away the 3D Viewport while Main still has its default share. The promoted Properties pane inherits the entire Main share because the Outliner's pixels are never charged to that share. The root then subtracts those pixels before distributing shares, so the Timeline loses about 21px and the former Main area gains them. The fixed Outliner and remaining Properties pane should occupy Main's old slot together.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: design
- cause: a nested fixed extent becomes a deduction from the whole parent share pool
- confidence: sure

## Flattening discards a zoom held by the split being removed
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:51 (settleSlot)
- scenario: In the Blender Layout preset, set the right column's strip zoom to Properties with `store.updateContainerConfig`, then merge away the Viewport. The right column is promoted and immediately flattened because the root itself is not zooming it. Its config disappears and the previously withheld Outliner reappears. The column should keep its own zoom until it is cleared.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: line
- cause: flattening checks only the parent's zoom
- confidence: sure

## Moving the last competing area out of a Blender split leaves a redundant split
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:12 (followBlenderMerges)
- scenario: Load the Blender Layout preset, install the follower, and use the store's `moveNode` to move the Outliner into the root strip. The right column keeps just Properties, but no node is unregistered and no zoom is cleared. The column survives as a destroy-locked split, so the root and Main still treat it as containing several editors for merge purposes. Moving the editor out should settle the source split just as removing it does.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: line
- cause: no listener for cross-parent moves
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
