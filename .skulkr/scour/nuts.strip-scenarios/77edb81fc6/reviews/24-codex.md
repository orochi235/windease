## A Blender split with no surviving editors remains in the layout
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:30 (settleSplit)
- scenario: Load the Blender Layout preset, install the merge listener and unregister both bl-outliner and bl-properties in one store transaction. Both events arrive after commit, with bl-right already empty. The listener skips it because there is no survivor. The empty, destroy-locked split still claims its width share beside bl-viewport, which should take over the freed space.
- evidence: read
- severity: low
- fix:
- size: function
- cause: settlement handles singletons only
- confidence: sure

## Flattening a Blender split leaves the root zoom pointing at a removed node
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:53 (flatten)
- scenario: In the Blender Layout story, zoom bl-main using the selector and merge away bl-viewport. The first unsplit promotes bl-right and transfers the root zoom to it. Flatten then removes bl-right while promoting its two editors. The root still names bl-right as its zoom target, so it lays out the full column again while the story still marks the frame zoomed and the selector shows '(none)'. The zoom state should agree with the visible layout and control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flatten removes the zoom target without clearing its reference
- confidence: sure

## Acme's seam clipping hides the keyboard focus indicator
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: Tab to a resize seam in Acme. The story draws the focus-visible outline outside the hit element, but the preset clips that element to a narrow strip inside its border. The focused seam looks the same as the others, leaving keyboard users without an indication of which seam they will resize.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hit-area clip also clips the external focus outline
- confidence: sure

## Acme's adjacent seams overlap across a one-pixel pane
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: Open Acme with the one-pixel +Errors pane and start a drag to the right of its layout box, between the centers of the two adjacent seams. The 1px gap and pane put the seam centers 2px apart, but the clip leaves each hit area 3px tall. In the 1px overlap the later-painted seam can take a press on the other seam's side of the midpoint, resizing the wrong pair of panes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clipped hit area exceeds minimum seam spacing
- confidence: sure

## Files read

src/nuts/strip-scenarios/helpers.ts
src/nuts/strip-scenarios/index.ts
src/nuts/strip-scenarios/pathological.ts
src/nuts/strip-scenarios/presets/acme.ts
src/nuts/strip-scenarios/presets/blender-merge.ts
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

<!-- done: 4 findings, files read: 16 -->
