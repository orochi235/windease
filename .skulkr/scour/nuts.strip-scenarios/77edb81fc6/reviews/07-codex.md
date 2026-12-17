## Acme's sliver windows have no usable tag or mouse drag grip
- where: src/nuts/strip-scenarios/presets/acme.ts:56 (ACME_PRESETS)
- scenario: Open acme-column and try to grab the tag on dat.h, fns.h, +Errors, or win. Strip intentionally honors their stored 1–3px heights despite the 18px minimum. The story clips each pane's header with overflow:hidden, and its inherited 3px top padding alone consumes the visible height. The filename and the 9px layout box disappear, so the tag cannot serve as the visible reorder grip described by the preset.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx, src/react/stories/exotic-strip.css
- size: function
- cause: below-minimum fixture extents also constrain the only rendered drag grip
- confidence: sure

## Firefox can move keyboard focus to an ordinary tab covered by the pinned strip
- where: src/nuts/strip-scenarios/presets/firefox.ts:68 (FIREFOX_PRESETS)
- scenario: In firefox-100-tabs, scroll right by 100px, click Pinned 3, and press Right Arrow. The story selects and focuses Tab 1, whose rendered x range is 20–96px within the scroll frame. It already fits in the browser's scrollport, so ordinary focus scrolling can leave it entirely behind the opaque pinned strip covering 0–120px. Keyboard selection should scroll the tab into the unobscured part of the strip.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: focus scrolling does not account for the pinned inset
- confidence: likely

## Zooming Firefox's pinned strip removes the tablist's keyboard entry point
- where: src/nuts/strip-scenarios/presets/firefox.ts:66 (FIREFOX_PRESETS)
- scenario: In firefox-100-tabs, select firefox-pinned in the story's Zoomed control. Strip shows the group and withholds the ordinary tabs. The story uses the zoom target as the selected tab id, but the group renders a Container and its three buttons have different ids. All three get aria-selected=false and tabIndex=-1, and clicking one cannot change the rendered selection while zoomed. The visible pinned tabs should retain a selected, tabbable button.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: the zoom target can be a container rather than a tab
- confidence: sure

## VS Code's nested editor can be hidden through an outer sidebar seam
- where: src/nuts/strip-scenarios/presets/vscode.ts:60 (VSCODE_PRESETS)
- scenario: Load vscode-every-sidebar into a Container at 1600px wide. Push the Explorer's right seam right until vs-center reaches its 220px floor, then continue past the hide threshold and release. The root strip can hide vs-center, so both the editor and Panel disappear despite the editor's hide lock. The center group should clamp at its floor, matching the editor protection on the inner seam and in vscode-hinted-sidebars.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/vscode.ts
- size: line
- cause: hide protection is on the leaf only, while the outer seam targets its parent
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
