## Merging an area in the recursive Blender preset leaves a blank strip

- where: src/nuts/strip-scenarios/presets/blender.ts:25 (blenderSplits)
- scenario: Open `blender-recursive-split` and drag the outermost seam left until `area-0` reaches 29px, then continue more than 24px and release. The drag writes pixel widths to both sides because neither has a share. Destroying `area-0` leaves `split-1` at its last written width, about 31px short of the viewport. The surviving side should fill the merged area, including the former seam.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender.ts
- size: function
- cause: mergeable siblings start without shares, so resize stores fixed widths
- confidence: sure

## The Blender workspace allows one seam drag to destroy a subdivided column

- where: src/nuts/strip-scenarios/presets/blender.ts:93 (BLENDER_PRESETS)
- scenario: In `blender-layout-workspace`, drag the seam after `bl-viewport` right to the 29px floor of `bl-right` and push past the 24px bury threshold. Releasing destroys the column and cascades through both Outliner and Properties. The recursive preset protects subdivided neighbors from this same gesture with a destroy lock. The workspace column should also clamp while it holds two editors.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender.ts
- size: line
- cause: missing destroy protection on a subdivided neighbor
- confidence: sure

## Merging the Outliner leaves a two-editor height floor in the Blender workspace

- where: src/nuts/strip-scenarios/presets/blender.ts:85 (BLENDER_PRESETS)
- scenario: Merge the Outliner into Properties with their seam, then drag the seam above Timeline upward. The main row still clamps at 54px, reserving two 26px headers and a 2px gutter even though the Viewport and Properties are now side by side and need only 26px of height. The stale floor takes 28px of available travel away from Timeline.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/blender.ts
- size: design
- cause: a fixed parent hint encodes the initial child count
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
