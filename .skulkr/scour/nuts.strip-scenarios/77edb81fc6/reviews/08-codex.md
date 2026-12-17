## Blender's main seam can shrink the right column below the space its two headers need

- where: src/nuts/strip-scenarios/presets/blender.ts:84 (BLENDER_PRESETS)
- scenario: Open Blender Layout Workspace and drag the Timeline's top seam upward while Outliner and Properties are both present. The outer strip can shrink bl-main to 26px. Its horizontal strip gives bl-right that same height, but bl-right needs 54px for two 26px headers and its 2px gap. The inner strip overflows its assigned region during an ordinary resize. The outer seam should stop while both right-column headers still fit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the main area's height floor accounts for only one header
- confidence: sure

## Acme's normal-height tags clip their own header

- where: src/nuts/strip-scenarios/presets/acme.ts:23 (ACME_CSS)
- scenario: Open Acme Column and inspect an 18px tag such as mkfile. The inherited header padding uses 6px vertically and the border uses another pixel, leaving only 11px of the pane for the 12px font's line box. The pane clips the header's bottom. A normal-height tag should show the complete tag line, with clipping reserved for the deliberately undersized slivers.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the tag height and header box metrics disagree
- confidence: sure

## Firefox's hover color hides the selected-tab indicator immediately after a click

- where: src/nuts/strip-scenarios/presets/firefox.ts:34 (FIREFOX_CSS)
- scenario: Open either Firefox strip, click another tab, and leave the pointer on it. The button changes to aria-selected="true", but the later hover rule has the same specificity as the selected rule and overrides its white background with the same gray used for hovering an inactive tab. The new selection should remain visually distinct while the pointer is over it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the hover rule overrides the selected rule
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
