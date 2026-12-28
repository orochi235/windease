## Flattening a Blender split drops its fixed extent
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:48 (flatten)
- scenario: Load the Blender Layout preset, install the merge follower, and set `bl-main` to a fixed 400px height with `store.patchPlacement`. Merge away `bl-viewport`. The first unsplit passes that 400px slot to `bl-right`, but `shareAxis` returns undefined for the fixed-height slot. The flatten then gives the Outliner and Properties a combined weight of 1 against the Timeline's weight of 96, drops the fixed extent, and lets the Timeline take nearly all the height above their floors. The two editors should inherit the height of the slot they replace.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed extents treated as unit shares
- confidence: sure

## Acme clips away the keyboard focus indicator on resize seams
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: Open the Acme preset and Tab to a resize separator. The story stylesheet draws the focus outline outside the hit element, but Acme clips that same element to an inset strip. The outline is outside the clip and disappears, leaving a keyboard user without a visible indication of which seam arrow keys will resize.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hit-area clipping also clips focus outline
- confidence: sure

## Acme's clipped resize targets still overlap beside one-pixel windows
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: In the Acme column, the dividers on either side of the 1px `+Errors` pane have centers 2px apart, including the 1px gap. Each clipped hit target extends 1.5px on both sides of its center, so the two hit areas share a 1px band to the right of the layout box. Starting a drag in the overlapped portion of one divider can grab the other divider and resize a different pair of windows.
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

<!-- done: 3 findings, files read: 16 -->
