## Hovering the selected Firefox tab removes its selected appearance
- where: src/nuts/strip-scenarios/presets/firefox.ts:34 (FIREFOX_CSS)
- scenario: Click Tab 1 with the mouse and leave the pointer over it → the tab becomes aria-selected but keeps the same gray hover background as an unselected tab. Its white selected background should remain visible immediately after selection.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: later hover rule overrides the equally specific selected rule
- confidence: sure

## The Blender timeline can squeeze the Outliner and Properties out of their allotted space
- where: src/nuts/strip-scenarios/presets/blender.ts:84 (blender-layout-workspace)
- scenario: Drag the divider above Timeline upward until the main area is 26px high, then release at the clamp. The Outliner and Properties still request two 26px headers plus a 2px divider, so the right column overflows its 26px slot by 28px. The divider should preserve room for both headers while both editors are present.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: parent height floor accounts for one header in a two-header column
- confidence: sure

## Merging at a recursive Blender divider can destroy every editor on the subdivided side
- where: src/nuts/strip-scenarios/presets/blender.ts:24 (blenderSplits)
- scenario: Drag the outermost divider toward the right through its clamp and release after it arms. The neighbor is split-1, so the destroy gesture cascades through it and removes areas 1 through 10 at once. A join should require an adjacent editor that shares the edge, leaving a subdivided neighbor intact.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: destructive overshoot applies to layout groups as well as editor leaves
- confidence: sure

## Scrolling right in a narrow tmux preview hides the status text
- where: src/nuts/strip-scenarios/presets/tmux.ts:9 (TMUX_CSS), src/nuts/strip-scenarios/presets/tmux.ts:24 (TMUX_ZOOMED_CSS)
- scenario: Open the zoomed preset in a 768px-wide preview and scroll the fixed 1366px layout to the right edge. The generated status line scrolls with the panes, carrying its left-aligned Z indicator out of view even though the editor remains zoomed. The terminal status should remain readable across the horizontal scroll range.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: status pseudo-element shares the horizontally scrolling frame without a sticky inset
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
