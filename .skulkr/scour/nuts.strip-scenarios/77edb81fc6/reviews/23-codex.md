## Merging the viewport exits a zoomed Blender main area
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:37 (settleSplit)
- scenario: In the Blender Layout workspace story, use the Zoomed selector to zoom the main area, then bury the 3D Viewport with its horizontal seam. Promoting the right column transfers the root's zoom from bl-main to bl-right, but flattening bl-right removes that target. The root strip then draws its ordinary layout again, including the timeline and bars, although the merge was inside the zoomed area and the user did not clear zoom.
- evidence: read
- severity: medium
- size: function
- cause: same-axis flattening dissolves the active zoom target
- confidence: sure

## Acme clips the keyboard focus indicator off its seams
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: Tab to the divider after mkfile in the Acme story. The shared strip story stylesheet draws a focus-visible outline outside the seam hit box, but the preset clips that element inside its top, bottom, and left edges. The outline is cut off and there is no visible indication of which divider arrow keys will move.
- evidence: read
- severity: medium
- size: line
- cause: seam hit clipping also clips the outer focus outline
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

<!-- done: 2 findings, files read: 16 -->
