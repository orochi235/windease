## Merging the Blender viewport exits zoom when the surviving split is flattened
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:35 (settleSplit)
- scenario: In the Blender Layout workspace choose bl-main in the Zoomed selector, then push the viewport seam past the viewport's floor and release to merge it away. The first unsplit transfers the root's zoom from bl-main to bl-right. The subsequent multi-child unsplit removes bl-right without a replacement for the zoom reference. The root falls back to its ordinary layout and the timeline and bars reappear. Keeping the surviving split while it owns the zoom would keep the Outliner and Properties occupying the zoomed workspace.
- evidence: read
- severity: medium
- size: function
- cause: flattening removes the active zoom target
- confidence: sure

## Acme clips away the keyboard focus outline on its resize dividers
- where: src/nuts/strip-scenarios/presets/acme.ts:18 (ACME_CSS)
- scenario: Tab to a divider in the Acme column. The strip story draws the focus-visible outline outside the affordance hit box, and the inset clip on that same element cuts the entire outline off. The divider can still receive keyboard resize input but the user cannot see which divider has focus.
- evidence: read
- severity: low
- size: function
- cause: hit-area clipping also clips focus paint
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
