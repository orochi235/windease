## The acme layout-box drag cannot move a window
- where: src/nuts/strip-scenarios/presets/acme.ts:48 (ACME_PRESETS)
- scenario: Open acme-column and drag the visible square on the mkfile tag to another unpinned slot. The square is a CSS pseudo-element and the strip declares no reorder source, so the window stays put. The preset describes that box as the grip for moving the window within the column.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: decorative grip without drag wiring
- confidence: sure

## Vertical swipes started on a tab cannot scroll the page in the three-tab Firefox preset
- where: src/nuts/strip-scenarios/presets/firefox.ts:90 (FIREFOX_PRESETS)
- scenario: On a touch device, open firefox-3-tabs and swipe up from a tab to reach the controls below the example. Whole-pane reorder without touchScroll sets touch-action to none, so the page does not scroll from that swipe. The same gesture on firefox-100-tabs scrolls natively, and holding still starts a reorder.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing touch hold mode on the short strip
- confidence: sure

## Blender's area merge leaves an empty band where the removed area was
- where: src/nuts/strip-scenarios/presets/blender.ts:66 (BLENDER_PRESETS)
- scenario: In blender-layout-workspace, drag the main/timeline seam down until the 26px timeline arms and release. The drag saves the main area's new pixel height and commitBury deletes the timeline. The top bar, main area, and status bar now all have stored heights, so the 26px timeline floor plus its 2px gap becomes unused space below the shifted status bar. The neighboring area should absorb that space in the demo's merge. The same problem leaves an empty band after merging Properties into Outliner.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: destroy drops the victim without giving its remaining extent to the survivor
- confidence: sure

## Obsidian's readable-width cap blocks narrowing the Files sidebar
- where: src/nuts/strip-scenarios/presets/obsidian.ts:27 (OBSIDIAN_PRESETS)
- scenario: Open obsidian-readable-line and drag the Files divider left from its initial 300px width. The Files pane has 100px of room above its minimum, and 620px of empty space already surrounds the note. Neighbor resizing insists on transferring every released pixel to the note, which is already at its 700px cap, so the divider cannot move left at all. The outer sidebar should narrow while the centered text stays capped.
- evidence: read
- severity: low
- fix:
- size: design
- cause: reading-width cap applied to the sidebar's resize neighbor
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
