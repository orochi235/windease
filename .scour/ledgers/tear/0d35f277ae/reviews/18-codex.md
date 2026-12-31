## Replacing a window under a pointer-driven warp can move its slot
- where: src/tear/wrap.ts:123 (placeFloatSlot)
- scenario: Set a layout pointer on a host drawing a desktop through the swell pass. Stack an earlier cascading window into a later one, so the new wrapper's implicit cascade position differs from the later window's original position. The slot lookup reads the pointer-warped position through row.inputAt, but the replacement float hook is called without that pointer. Warp inverts a different transform, so the persisted coordinates do not reproduce the original slot under the same pointer.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts, src/store/replace-slot.ts
- size: function
- cause: the position lookup and the float hook use different pointer inputs
- confidence: sure

## An in-place dock can succeed while leaving the pane outside the stack
- where: src/tear/dock.ts:50 (docksInPlace)
- scenario: Use desktopStrategy(stackStrategy), with an icon as a tab and a regular desktop window as its sibling. Call dockNode for the window with its existing parent and the desktop strategy as from. The check sees an effective stack and a floating window. It clears the window's x/y, but the desktop layer still classifies it as a window, so it falls back to a cascade position and never joins the tabs. The in-place dock should require that the cleaned pane can enter the stack, as the drag path already does.
- evidence: read
- severity: medium
- size: function
- cause: in-place detection checks the source layer without checking tab admission after cleanup
- confidence: sure

## Headless wrapping can copy a float placement that only works for the old child ID
- where: src/tear/wrap.ts:100 (placeFloatSlot)
- scenario: Use the token-based strategy from src/tear.layout-inputs.test.ts that writes the child ID into placement.token and only draws items whose token matches their ID. Float a pane without the optional container extent, then stack another pane onto it before any layout runs. The wrapper copies the old token because slot placement exits before calling the hook. On the first layout the wrapper is missing. The operation should preserve a usable slot for the replacement or refuse if the required geometry is unavailable.
- evidence: read
- severity: medium
- size: design
- cause: missing geometry silently bypasses rebinding ID-dependent placement
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 3 findings, files read: 7 -->

