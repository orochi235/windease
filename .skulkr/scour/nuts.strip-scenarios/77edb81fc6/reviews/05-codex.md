## Scrolling Firefox tabs show through the pinned tab backgrounds
- where: src/nuts/strip-scenarios/presets/firefox.ts:35 (FIREFOX_CSS)
- scenario: Select an ordinary tab in firefox-100-tabs and scroll it beneath the pinned tabs. The pinned buttons have transparent backgrounds in their normal state, and the opaque wrapper rule never matches. Container puts a MeasuredContent div between the data-node wrapper and the .ff-pinned button. Its display: contents does not remove it from the selector tree. The pinned area should cover the scrolling labels and selected-tab background.
- evidence: read
- severity: medium
- size: line
- cause: direct-child selector skips a DOM wrapper
- confidence: sure

## Dragging a pinned Firefox tab can move it out of the pinned block
- where: src/nuts/strip-scenarios/presets/firefox.ts:9 (firefoxPinned)
- scenario: In firefox-100-tabs, drag Pinned 1 past Tab 4 and release. The preset enables reordering for every tab and leaves pinned tabs movable. The store holds a pin against other nodes but changes its slot when that node is itself reordered. Pinned 1 moves into the regular tab run and can sit there until the scroll offset reaches its sticky position. It should stay in the leading pinned block.
- evidence: read
- severity: medium
- size: line
- cause: pinning preserves slots against other tabs only
- confidence: sure

## The three-tab Firefox preset blocks touch panning on narrow screens
- where: src/nuts/strip-scenarios/presets/firefox.ts:90 (FIREFOX_PRESETS)
- scenario: Open firefox-3-tabs on a 390px-wide touchscreen. The frame scrolls horizontally and the 225px tab buttons extend beyond it, but a swipe beginning on a visible tab cannot pan to Tab 3. The reorder wrapper applies touch-action: none because this preset omits touchScroll. A normal swipe should pan the frame, as in firefox-100-tabs.
- evidence: read
- severity: medium
- size: line
- cause: missing touch scroll policy on reorder sources
- confidence: sure

## The Acme tag draws a layout control that cannot grow or move a window
- where: src/nuts/strip-scenarios/presets/acme.ts:24 (ACME_CSS)
- scenario: Open acme-column and click the purple box at the left of the mkfile tag, or drag that box past another tag. The description identifies it as Acme's grow and move control, but the box is a CSS pseudo-element on the plain title and the preset never enables reordering or supplies a grow action. Both gestures leave the layout unchanged.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: design
- cause: an interactive product control is drawn as decoration
- confidence: sure

## The tmux even-horizontal preset draws a 118px final pane after thirty-nine 24px panes
- where: src/nuts/strip-scenarios/presets/tmux.ts:47 (TMUX_PRESETS)
- scenario: Open tmux-even-horizontal-40. After thirty-nine 8px borders, 1054px is left for forty panes. Each 26.35px share rounds to 24px, so the final pane receives all 94px of rounding drift and is 118px wide. The preset describes an even-horizontal layout in whole character cells. The final pane is nearly five times as wide and is not a whole cell count. A cell-aligned viewport such as 1280px preserves the final-pane remainder while making it just one cell.
- evidence: read
- severity: low
- size: line
- cause: viewport produces row-wide rounding drift and a fractional cell
- confidence: sure

## The Emacs preset describes a split sequence that its own minimum makes impossible
- where: src/nuts/strip-scenarios/presets/emacs.ts:23 (EMACS_PRESETS)
- scenario: Follow the displayed source by repeatedly splitting side by side on the 1366px frame with a ten-column, 80px minimum. Even ignoring gaps, only seventeen windows can fit, so Emacs refuses a split before the eighteen-window fixture can exist. Eighteen successive splits would also produce nineteen windows starting from one. Describe the intended overcommitted test state as an existing eighteen-window layout narrowed after the splits.
- evidence: read
- severity: low
- size: line
- cause: fixture provenance assumes splits can create an overcommitted layout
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

<!-- done: 6 findings, files read: 15 -->
