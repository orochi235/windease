## Blender’s main area keeps the two-header minimum after a merge
- where: src/nuts/strip-scenarios/presets/blender.ts:85 (BLENDER_PRESETS)
- scenario: Open blender-layout-workspace, merge the Outliner into Properties by burying the Outliner at its seam, then drag the Timeline seam upward. The surviving Properties editor needs one 26px header, but the main row still stops shrinking at 54px, the budget for two headers and a 2px seam. The remaining editor should be able to shrink to one header.
- evidence: read
- severity: low
- fix:
- size: design
- cause: static minimum derived from the initial child count
- confidence: sure

## Obsidian’s 700px readable-line cap leaves only 636px for the note
- where: src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)
- scenario: Open obsidian-readable-line at its 1920px viewport. The note is wide enough to reach the cap, but the shared border-box rule puts both 32px padding edges inside the 700px maximum. The note content gets 636px, while the preset describes a 700px cap on the readable line.
- evidence: read
- severity: low
- fix: e2e/exotic-strip.spec.ts
- size: line
- cause: content limit applied to the padded border box
- confidence: sure

## Blender’s workspace seam can delete multiple editors in one merge
- where: src/nuts/strip-scenarios/presets/blender.ts:93 (BLENDER_PRESETS)
- scenario: Open blender-layout-workspace and push the seam to the right of the 3D Viewport until the right column reaches its 29px floor, then push another 24px and release. The shared destroy policy buries the bl-right container and cascades through both Outliner and Properties. Joining across the edge of one area should never silently remove two editors. Dragging the Timeline seam upward can likewise bury bl-main with every editor inside it. The recursive Blender preset already guards its split containers against this outcome.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: destroy-enabled seams border unlocked split containers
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

<!-- done: 3 findings, files read: 15 -->
