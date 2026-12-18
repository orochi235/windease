## Blender workspace seam overshoot can destroy several editors at once
- where: src/nuts/strip-scenarios/presets/blender.ts:81 (BLENDER_PRESETS)
- scenario: Open `blender-layout-workspace`, drag the seam above Timeline upward until the main region hits 54px, then continue upward more than 24px and release. The destroy gesture can unregister `bl-main` and cascade through 3D Viewport, Outliner, and Properties. Dragging the vertical seam right past the right column's 29px floor can similarly destroy Outliner and Properties together. The preset describes merging adjacent areas, and its recursive split preset protects subdivided neighbors from this gesture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: workspace split containers lack destroy locks
- confidence: sure

## Blender keeps a two-header height floor after the right column has one editor
- where: src/nuts/strip-scenarios/presets/blender.ts:85 (BLENDER_PRESETS)
- scenario: Merge Outliner into Properties using their seam. Then raise the Timeline seam to shrink the main region. The seam stops at 54px because the main region still reserves two 26px headers and their gap, even though 3D Viewport and the remaining Properties editor sit side by side and need only 26px vertically.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fixed parent floor assumes both right-hand editors survive
- confidence: sure

## An Acme sliver can intercept a neighboring movable seam
- where: src/nuts/strip-scenarios/presets/acme.ts:17 (ACME_CSS)
- scenario: Reorder the 2px `dat.h` window immediately after `main.c`, ahead of a tag-line-height window. Grab the visible divider just below `main.c` outside the layout-box column and drag upward to grow `dat.h`. The divider after `dat.h` is only 3px away (the sliver and a 1px gap). Its padded hit box paints later and covers the center of the wanted divider, so the drag starts on the divider between two floor-bound windows and neither window grows. The preset's clip only reserves the left 22px for reordering and leaves the vertically overlapping hit areas in place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sliver preset clips hit areas horizontally only
- confidence: likely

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
