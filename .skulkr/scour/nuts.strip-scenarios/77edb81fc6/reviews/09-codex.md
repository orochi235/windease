## The negative stored-size fixture collapses both panes when the invalid size is ignored
- where: src/nuts/strip-scenarios/pathological.ts:87 (PATHOLOGICAL)
- scenario: Run negative-explicit at 300×50. Strip ignores the negative width, leaving a hint-sized row. With fill off and no default size, both panes receive a 0px request. The fixture should isolate the bad write and show the affected pane returning to the same visible allocation as its sibling.
- evidence: read
- severity: low
- size: line
- cause: fixture relies on leftover allocation after the only explicit size is discarded
- confidence: sure

## The Blender timeline seam can destroy the entire editor region
- where: src/nuts/strip-scenarios/presets/blender.ts:84 (BLENDER_PRESETS)
- scenario: In blender-layout-workspace, drag the seam above Timeline upward until bl-main reaches its 26px floor, then keep pulling past the bury threshold and release. The same destroy policy that merges away Timeline in the other direction treats bl-main as a single victim and removes its whole subtree, including 3D Viewport, Outliner and Properties. A merge in this preset should remove an individual area and preserve the other editors.
- evidence: read
- severity: medium
- size: line
- cause: the shared destroy policy includes a structural container with no destroy lock
- confidence: sure

## Keyboard focus can move behind the Firefox pinned tabs
- where: src/nuts/strip-scenarios/presets/firefox.ts:68 (FIREFOX_PRESETS)
- scenario: In firefox-100-tabs, scroll horizontally by 690px and select Tab 11. Press Left twice to select Tab 9. Tab 9 is at x=38–114 relative to the scrollport, entirely inside the scrollport and entirely behind the opaque 120px pinned strip. The story calls focus() on it, and the browser can leave the scroll position alone because the button is already inside the scrollport. The selected tab and its focus indicator should be visible to the right of the pinned strip.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/firefox.ts, src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: keyboard navigation uses the full scrollport without accounting for the pinned pane
- confidence: likely

## Obsidian’s note chrome exceeds the space left between its sidebars
- where: src/nuts/strip-scenarios/presets/obsidian.ts:9 (OBSIDIAN_CSS)
- scenario: In obsidian-readable-line, drag the left divider right until the note is 40px wide. The strip allows that width because ob-note has no minimum, but the note element still has 32px of padding on each side. Even with border-box sizing, the rendered note box is at least 64px wide and extends 24px past its allotted slot into the outline sidebar. The cap and its padding should adapt to the available note width.
- evidence: read
- severity: low
- size: line
- cause: fixed horizontal padding on the pane box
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

<!-- done: 4 findings, files read: 15 -->
