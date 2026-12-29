## Flattening a Blender split with a fixed child shrinks the unrelated Timeline
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:76 (flatten)
- scenario: Load blender-layout-workspace, set bl-outliner's placement.size.h to 120 using patchPlacement as in the existing fixed-child tests, leave bl-main on its original share, then merge bl-viewport. The Outliner's 120px now comes out of the root's share pool, but Properties receives the entire old bl-main share. The Timeline shrinks from 96px to about 75px while Properties grows. The fixed child should consume space from the promoted split's former slot.
- evidence: read
- severity: medium
- fix: src/layout/strip.exotic.test.ts
- size: design
- cause: fixed child moved into the outer pool without compensating the promoted share
- confidence: sure

## Flattening a zoomed Blender split discards its active zoom
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:51 (settleSlot)
- scenario: Load blender-layout-workspace with followBlenderMerges, set bl-right's zoom to bl-outliner through updateContainerConfig, then merge bl-viewport. bl-right takes bl-main's slot and is immediately flattened because its axis matches the root. Properties reappears even though the Outliner survived and its zoom was never cleared. The promoted split should retain its zoom until it is cleared.
- evidence: read
- severity: medium
- fix: src/layout/strip.exotic.test.ts
- size: line
- cause: flatten guard checks parent zoom only
- confidence: sure

## Flattening a floor-bound Blender column moves the Timeline seam
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:79 (flatten)
- scenario: In the Blender Layout workspace, drag the main row's lower seam up to its 54px minimum, then merge the 3D Viewport into the right column. Before the merge, the two right editors each occupy their 26px minimum. Flattening splits the old outer share in the original 200-to-262.4 ratio, so Properties grows above 26px while the Outliner still clamps at 26px. The Timeline loses more height than the new divider accounts for. The two editors already fit their floors in the old slot and should retain those extents.
- evidence: read
- severity: medium
- fix: src/layout/strip.exotic.test.ts
- size: design
- cause: raw inner weights substituted for floor-constrained extents
- confidence: likely

## A hidden Blender editor takes share away from its visible sibling during flattening
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:71 (flatten)
- scenario: Load blender-layout-workspace, call hideNode on bl-properties, then merge bl-viewport while followBlenderMerges is active. The Outliner initially fills the entire right column. Flatten counts the hidden Properties editor in the weight total even though layout skips it, so the visible Outliner receives less than half the old split share and the Timeline grows to about 181px. The Outliner should keep the available extent of the old slot while Properties is hidden.
- evidence: read
- severity: low
- fix: src/layout/strip.exotic.test.ts
- size: function
- cause: hidden child included in the visible share denominator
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
