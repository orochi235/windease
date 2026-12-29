## Flattening a shared Blender split counts a fixed child twice
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:76 (flatten)
- scenario: In blender-layout-workspace, save the Outliner at a fixed 120px via patchPlacement, leaving the main split and Timeline on their original shares. Then merge away the 3D Viewport. The Outliner now takes 120px directly from the root's pixel budget, and Properties receives the entire old main split share from the remaining budget. The Timeline loses roughly 22px even though the merge was wholly inside the main area. Properties should receive the portion of the old main slot left after its fixed sibling and internal seam.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: design
- cause: full slot share retained after moving fixed pixels outside the slot
- confidence: sure

## Merging a Blender area discards the surviving split's own zoom
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:51 (settleSlot)
- scenario: Load blender-layout-workspace and set the right column's strip zoom to bl-outliner with updateContainerConfig. Merge away bl-viewport. Unsplit promotes bl-right into the root, then immediately flattens it because both strips are vertical and the root itself has no zoom. This destroys the right column's zoom state and reveals Properties. The right column should stay intact until its own zoom is cleared.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: line
- cause: flatten eligibility checks the parent's zoom but omits the split's zoom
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
