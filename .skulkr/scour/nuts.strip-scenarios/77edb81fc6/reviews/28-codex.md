## Blender flattening lets a fixed child take space from the Timeline
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:67 (flatten)
- scenario: In the Layout workspace, use the documented fixed-pixel placement API to give the Outliner a 200px height while the main area and Timeline keep their default shares. Merge the 3D Viewport into the right column. The Outliner now reserves 200px from the root's share budget, and the Properties editor inherits the full weight of the former main area. The Timeline drops from 96px to about 61px even though neither its seam nor its saved share changed. The promoted editors should divide the old main slot and leave the Timeline in place.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: design
- cause: a child's local pixel reservation is deducted from the parent share pool without converting the remaining weights
- confidence: sure

## Blender flattening drops a fixed split's saved extent when every child has a pixel size
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:84 (flatten)
- scenario: Use the documented fixed-pixel placement API to set the main area's height to 400px and each right-column editor's height to 250px. Merge away the Viewport. Before flattening, the column fits both editors and a 2px gap inside the 400px main slot. After flattening, the 250px requests move unchanged into the root, where both fit at full height and together occupy 502px. The Timeline loses 102px. Flattening should continue to fit the two editors within the saved main slot.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: function
- cause: only flexible children receive an extent from the outgoing split
- confidence: sure

## Blender flattening discards the promoted split's own zoom
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:51 (settleSlot)
- scenario: In the Layout workspace, set the right column's strip zoom to the Outliner using the documented strip zoom option and merge away the 3D Viewport. The right column takes the main slot, then flattening immediately destroys its zoom configuration and exposes Properties. As with a split selected by its parent's zoom, the zoomed column should keep its editors in place until it is unzoomed.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: line
- cause: flattening checks only the parent strip's zoom
- confidence: sure

## Blender flattening allocates part of the main area to an editor that is hidden
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:71 (flatten)
- scenario: In the Layout workspace, hide the Outliner with the documented `store.hideNode` API, then merge away the Viewport. Properties fills the right column before the merge, but flattening still allocates the Outliner's normal share to it. Root layout skips the hidden Outliner, so the Timeline grows from 96px to about 149px at Properties' expense. Properties should retain the visible main slot while the Outliner is hidden.
- evidence: read
- severity: low
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: function
- cause: share distribution includes hidden children
- confidence: sure

## Blender flattening can shrink a surviving editor past its header floor
- where: src/nuts/strip-scenarios/presets/blender-merge.ts:76 (flatten)
- scenario: Give the main slot and the Outliner both a fixed height of 400px through the documented placement API. Keep Properties on its default share, then merge away the Viewport. The nested row would squeeze the Outliner to 372px to fit the seam and Properties' 26px header. Flattening subtracts the Outliner's raw 400px request and writes an explicit 0px height to Properties. Strip honors explicit sizes below the floor, so the surviving editor disappears instead of keeping its header.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/blender-merge.ts
- size: function
- cause: raw pixel requests are deducted before the surviving editor's floor is reserved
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

<!-- done: 5 findings, files read: 16 -->
