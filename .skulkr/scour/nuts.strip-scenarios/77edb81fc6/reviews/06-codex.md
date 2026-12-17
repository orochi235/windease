## Sticky pinned tabs can cover the focused Firefox tab
- where: src/nuts/strip-scenarios/presets/firefox.ts:38 (FIREFOX_CSS)
- scenario: Open the 100-tab preset, press End to select the last tab, then hold ArrowLeft until selection reaches the leading edge of the scrolled frame. The story focuses each new tab with the browser's default scrolling, which accounts for the frame edge but reserves no space for the 120px overlay. The focused ordinary tab can sit wholly under the pinned group, where its focus and selection are invisible. Keep the focused ordinary tab in the unobscured part of the frame.
- evidence: read
- severity: medium
- size: line
- cause: sticky overlay absent from scroll padding
- confidence: likely

## All three pinned Firefox tabs have the same visible identity
- where: src/nuts/strip-scenarios/presets/firefox.ts:39 (FIREFOX_CSS)
- scenario: Open the 100-tab preset and look for Pinned 2, then reorder the pinned tabs. Each button hides its distinct title at zero font size, draws the same glyph, and has no hover title. A sighted user cannot tell which of the identical icons moved or which to click after reordering. Give each pinned tab a distinct visible icon or show its title on hover.
- evidence: read
- severity: low
- size: function
- cause: one shared glyph replaces all visible labels
- confidence: sure

## Resize hit areas cover the drag handles of the collapsed acme windows
- where: src/nuts/strip-scenarios/presets/acme.ts:48 (ACME_PRESETS)
- scenario: Open acme-column and try to reorder dat.h or fns.h by dragging its tag. Each window is 2px high, while the full-width resize hit areas above and below extend 6px from their seams. A press anywhere on either tag hits an affordance, so the story never starts the advertised reorder gesture. Leave a pointer target on the tag even when its window is a sliver.
- evidence: read
- severity: medium
- size: function
- cause: full-width resize targets overlap the tag handles
- confidence: sure

## The Obsidian note can outgrow its own layout slot
- where: src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)
- scenario: In obsidian-readable-line, move the note's right seam left until the note's slot is 40px wide. The note has no layout floor, but its fixed 32px padding on both sides gives its border box a minimum of 64px even with border-box sizing. Its title has no content width and the box extends 24px into the outline's slot. Let the padding shrink with the slot or stop the seam at a width that accommodates the note.
- evidence: read
- severity: low
- size: line
- cause: fixed horizontal padding with no minimum slot width
- confidence: sure

## The outer VS Code seam can hide the protected editor through its parent
- where: src/nuts/strip-scenarios/presets/vscode.ts:60 (VSCODE_PRESETS)
- scenario: Mount vscode-every-sidebar's preset tree in a resizable host and widen the root to 1600px. Drag the Explorer seam right until vs-center reaches 220px, continue past the bury threshold, and release. The outer seam checks the hide lock on vs-center, which has none, and hides the full editor and panel subtree. The editor's own hide lock protects it only on the nested seam. Protect the center group on the outer seam as well.
- evidence: read
- severity: medium
- size: line
- cause: hide lock attached only to the nested editor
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
