## The Emacs preset describes a split sequence that cannot produce its starting layout
- where: src/nuts/strip-scenarios/presets/emacs.ts:24 (EMACS_PRESETS)
- scenario: Start with a single window in the stated 1366px frame and run the caption's eighteen C-x 3 commands. At 80px per pane and 1px per divider, even seventeen panes would need 1376px, so Emacs's refusal described by the preset prevents reaching the fixture. Eighteen successful splits in a wider frame would also produce nineteen panes, while the fixture contains eighteen. A sequence that creates eighteen panes in a wider frame before narrowing it would account for the intended overflow stress.
- evidence: read
- severity: low
- fix: none beyond where
- size: line
- cause: caption omits the frame resize and confuses pane count with split count
- confidence: sure

## The tmux even-horizontal preset opens with a final pane nearly five times wider than the others
- where: src/nuts/strip-scenarios/presets/tmux.ts:47 (TMUX_PRESETS)
- scenario: Open tmux-even-horizontal-40 at its supplied 1366px width. After 39 one-cell gaps, 1054px remains. The strip rounds each 26.35px base to 24px and assigns the accumulated 94px drift to the last pane, leaving it 118px wide. An even-horizontal example should distribute the eleven extra whole cells across panes, with just two spare pixels left over. The current preset illustrates the strip's rounding rule, but the picker labels its result as tmux's equal-width layout.
- evidence: read
- severity: low
- fix: none beyond where
- size: line
- cause: fixture presents accumulated rounding drift as an even layout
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

<!-- done: 2 findings, files read: 15 -->
