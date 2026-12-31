## Docking in place moves a pane off its assigned page
- where: src/tear/dock.ts:77 (prepareDock)
- scenario: Put a stack under a floating wrapper and wrap that in an assigned pager. On page 2, float a pane over the stack, then call dockNode into that same parent with the pager strategy as from. Dock cleanup deletes page because the pager exposes it among its float keys. The same-parent move runs metadata and stack selection but skips landOn, so page layout treats the pane as assigned to page 0 and the newly docked tab disappears from page 2.
- evidence: read
- severity: medium
- fix: src/tear/metadata.ts
- size: function
- cause: same-parent cleanup removes the parent's page assignment
- confidence: sure

## A transfer can place a warped window using the size it just discarded
- where: src/tear/float.ts:204 (evaluateFloatPlacement)
- scenario: Use the size-writing hook exercised in src/tear.layout-inputs.test.ts with a pane that already has a different fixed size. Transfer it without an explicit size to a desktop wrapped in Warp tilt, supplying from. Warp inverts the requested corner using incoming.placement.size from the old hook. Transfer cleanup then restores the pane's own fixed size, so the destination projects a different rectangle and its corner misses the requested point.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: the placement hook sees the source-owned size before transfer cleanup
- confidence: sure

## A replacement float slot drops the pointer used to lay it out
- where: src/tear/wrap.ts:122 (placeFloatSlot)
- scenario: Take the implicit desktop cascade case in src/tear.layout-inputs.test.ts where stacking A onto B removes A from ahead of B and the new wrapper must stay where B was drawn. Wrap desktop in Warp swell and set the host pointer near B with a nonzero lift. The original slot is measured with the pointer's swell field applied. The corrective float hook receives the displaced corner without the pointer, so it stores that corner as the desktop position and the next layout applies swell again.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: slot measurement and float placement use different pointer inputs
- confidence: likely

## A pane loses its captured measurement when the source container survives
- where: src/tear/hosts.ts:132 (holdMeasured)
- scenario: Transfer a content-sized pane out of a stack with other tabs. Supply FloatInput.naturalSizeOf from a headless renderer that returns measurements for the container's current children, as a renderer can when it reads store.truth.getChildren. The initial read captures the pane's size. After moveNode updates membership, the source still exists and the reader no longer returns a size for that pane. holdMeasured ignores the captured value, so the destination hook receives incoming.natural as undefined. A Warp float hook can then invert the corner without the extent that it needs.
- evidence: read
- severity: medium
- fix: src/tear/hosts.ts
- size: function
- cause: fallback checks source existence instead of measurement availability
- confidence: sure

## Files read
src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts
<!-- done: 4 findings, files read: 7 -->
