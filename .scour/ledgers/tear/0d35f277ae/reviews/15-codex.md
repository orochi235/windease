## Docking within a paged stack moves the tab to page zero
- where: src/tear/dock.ts:81 (prepareDock)
- scenario: On page 2 of an assigned page(floating(stack)) container, float one of that container's tabs and then dock it back into the same container with its strategy as from. The page wrapper lists page among its float keys, so the cleanup deletes the page assignment. The same-parent move does not run the cross-parent land hook that would give it a page. The tab falls onto page 0 and disappears from the shown page even though it was docked in place.
- evidence: read
- severity: medium
- fix: src/tear/metadata.ts
- size: function
- cause: cross-parent cleanup reused for same-parent docking
- confidence: sure

## Imperative docking strips authored icon coordinates that drag docking preserves
- where: src/tear/metadata.ts:71 (dockPlacementFor)
- scenario: Make an icon with placement { icon: true, x: 80, y: 60 } under desktopStrategy(gridStrategy), as in tear.wrapped-desktop.test.ts. Call dockNode into another stack with the desktop as from, as the public API example supplies the source strategy. It deletes x and y even though this is an authored icon the hook did not float. Drag docking and structural wrapping check holdsFloat and preserve those coordinates, which the icon needs when moved back.
- evidence: read
- severity: medium
- fix: src/tear/dock.ts
- size: function
- cause: float key ownership inferred solely from the source strategy
- confidence: sure

## Imperative docking can leave a window floating over the stack
- where: src/tear/dock.ts:51 (docksInPlace)
- scenario: Float an ordinary window in a desktopStrategy(stackStrategy) container and call dockNode with that same container and its desktop strategy as from. The desktop draws icons as tabs and ordinary windows in its floating layer. docksInPlace sees an effective stack and a floated pane, so the command succeeds and clears x/y. The remaining placement still describes an ordinary window, which the desktop cascades as a window. The drag path checks takesTab after projected cleanup and declines this dock.
- evidence: read
- severity: medium
- fix: src/tear/metadata.ts
- size: function
- cause: in-place dock checks the original layer but never verifies the resulting layer
- confidence: sure

## Wrapping a cascaded desktop window applies pointer swell twice
- where: src/tear/wrap.ts:121 (placeFloatSlot)
- scenario: Use the cascade setup in tear.test.ts where stacking the first desktop window onto the second removes the first implicit slot. Wrap the desktop in Warp with swell and set the mounted host pointer near the second window. locate gets the swelled corner from layout, but place sends that corner to Warp without the pointer needed to invert swell. Once the first window leaves, restore persists the incorrect corner to compensate for the lost cascade slot. Layout swells that stored corner again and the group jumps.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: slot location and replacement placement receive different pointer inputs
- confidence: sure

## A float transfer plans its corner using a size that it then removes
- where: src/tear/float.ts:204 (evaluateFloatPlacement)
- scenario: Use the fixed-size float hook exercised in tear.layout-inputs.test.ts to float a pane whose own fixed size is 120 by 80, with the hook temporarily replacing it with 300 by 200. Transfer it without an explicit tear size to a desktop wrapped in Warp with swell and a live pointer near the drop. Warp uses the incoming item's 300 by 200 size to invert the drawn corner. The later source cleanup restores 120 by 80, so the size-dependent swell draws the pane at a different corner than requested.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the arriving layout item is projected before source float metadata is cleaned up
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 5 findings, files read: 7 -->
