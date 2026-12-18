## A Blender workspace seam can destroy an entire subdivided region
- where: src/nuts/strip-scenarios/presets/blender.ts:81 (BLENDER_PRESETS)
- scenario: Drag the Main/Timeline seam upward until Main reaches its 54px floor, then push another 24px and release. The preset lets the seam bury Main, cascading through the 3D Viewport, Outliner, and Properties in one gesture. Dragging the Viewport/Right seam into the Right column likewise deletes both of its editors. The recursive Blender preset protects subdivided neighbors from this same merge gesture.
- evidence: read
- severity: medium
- size: line
- cause: missing destroy locks on subdivided regions
- confidence: sure

## The acme layout box is visually clipped out of the collapsed windows
- where: src/nuts/strip-scenarios/presets/acme.ts:26 (ACME_CSS)
- scenario: Open acme-column and look at dat.h, fns.h, or +Errors. Their explicit 1–2px sizes clip the baseline-aligned 9px layout box inside the 17px title line. The seam hit region leaves room to start a drag there, but the blue control that identifies the drag target is clipped away.
- evidence: read
- severity: low
- size: line
- cause: baseline-aligned drag marker in a clipped title
- confidence: sure

## The Obsidian note loses its entire content width at the allowed resize floor
- where: src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)
- scenario: In obsidian-readable-line, drag the Files/Note seam toward the Note until it reaches its 64px floor. The note uses border-box sizing, and its two 32px paddings consume all 64px, so even the Note title is clipped away while the pane remains open. The readable-line styling should leave room for note content at the minimum allowed pane width.
- evidence: read
- severity: low
- size: line
- cause: fixed horizontal padding consumes the minimum width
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
