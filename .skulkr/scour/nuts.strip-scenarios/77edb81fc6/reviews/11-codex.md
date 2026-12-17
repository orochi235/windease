## The Blender workspace lets the Timeline squeeze the right column below the height of its two headers
- where: src/nuts/strip-scenarios/presets/blender.ts:84 (BLENDER_PRESETS)
- scenario: Open the Layout workspace and drag the seam above Timeline upward. The root strip allows the main area to shrink to 26px, but its right-hand strip needs 54px for the 26px Outliner and Properties headers and their 2px gap. The right-hand layout overflows its allocated area, so both editors cannot remain visible in their own slots. The main area's vertical floor should include the stacked headers and gap.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender.ts
- size: line
- cause: parent floor omits nested strip floors
- confidence: sure

## Resizing an Obsidian sidebar can make the note chrome wider than its layout slot
- where: src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)
- scenario: In the 1920px preset, drag the Files seam right until the center slot is narrower than 64px. The note is allowed to shrink to zero, but its 32px padding on each side gives its CSS box a 64px minimum even with border-box sizing. The box extends into the Outline's slot instead of staying inside the note's allocated width. The padding needs to shrink with the slot, or the note needs a matching layout floor.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/obsidian.ts
- size: line
- cause: fixed padding exceeds the resizable pane minimum
- confidence: sure

## The VS Code editor hide lock does not protect the editor from the outside seams
- where: src/nuts/strip-scenarios/presets/vscode.ts:60 (VSCODE_PRESETS)
- scenario: Load the every-sidebar preset in a 1000px-wide host. Drag the Explorer seam right until the center area reaches 220px, continue past the hide threshold, and release. The root strip hides `vs-center`, taking the editor and panel out of view together. Only `vs-editor` has the hide lock, so it protects the editor from the panel seam but cannot protect its parent from a sidebar seam. The sidebar seams should clamp on the editor side.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/vscode.ts
- size: line
- cause: hide lock is missing from the outer strip's center child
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
