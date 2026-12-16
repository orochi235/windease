## An open window's depth toggle can exchange which minimized window gets an icon
- where: src/layout/desktop/dispatch.ts:191 (dispatchDesktop)
- scenario: With a one-slot icon grid and child order [open, minimized A, minimized B], A has the icon and B is shaded. Toggle depth on open. The window-only reorder treats B's slot as interchangeable with open's and produces [B, A, open]. B now has the icon and A becomes shaded. Changing the open window's depth should preserve the icon layer's order and admission.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: shaded icon candidates included in the reorder slots
- confidence: sure

## Restoring an icon displaces a move-locked cascaded window
- where: src/layout/desktop/dispatch.ts:239 (dispatchDesktop)
- scenario: Put a minimized implicit window before a move-locked implicit window on a desktop with room in its icon layer. Click the icon's restore control. The minimize proposal is returned without any cascade simulation, so the restored window consumes the first slot and the locked window jumps from (0,0) to (24,24). The locked peer should keep its shown position just as it does when another window enters or leaves the cascade through a title drag or zoom.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: minimize and restore bypass cascade preservation
- confidence: sure

## East resize shifts the displayed origin of a move-locked clamped window
- where: src/layout/desktop/dispatch.ts:141 (resizeWindow)
- scenario: In a 300px desktop with clamp 'all', a 100px window stored at x=280 displays at x=200. Lock move and drag the east edge inward by 20px. The code keeps stored x=280 and writes width 80, so layout moves x to 220 and leaves the east edge at 300. East resize should keep the displayed west edge fixed, while preserving the stored position protected by the move lock.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: edge travel ignores size-dependent clamping of a locked origin
- confidence: sure

## Toggling depth also swaps the positions of ordinary cascaded windows
- where: src/layout/desktop/dispatch.ts:58 (holdCascade)
- scenario: With depth controls enabled, open two unlocked windows without explicit positions. They show at (0,0) and (24,24). Click the rear window's depth control. The reorder raises it and exchanges their coordinates, since holdCascade only saves positions for move-locked windows. A stacking control should preserve the displayed positions, as a desktop focus raise does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth reorder preserves only move-locked cascade slots
- confidence: sure

## Mirroring reverses the seam slices visually but keeps their original hit padding
- where: src/layout/desktop/mirror.ts:59 (flipAffordance)
- scenario: Use a resizable horizontal strip for icons, with three icons and a zero-width middle pane so the two seams coincide. Strip splits the band into two slices. Set iconFrom 'top-right'. The right-hand slice still advertises index 0, so the React hit region extends left into the neighboring slice and its grab origin points away from the shared seam. Each mirrored slice should keep its outward padding and the shared logical grab origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: seamSlice index omitted from reflection
- confidence: sure

## A focus raise can move a shaded fallback even when it is move-locked
- where: src/layout/desktop/strategy.ts:165 (desktopStrategy float.hasImplicitPosition)
- scenario: Use a one-slot icon layer occupied by a permanent icon. Put an implicit open window next in order and an implicit minimized window after it. The minimized window is a shade at (24,24). With lock.move on the shade and raise 'focus' on the desktop, focus the open window. The host raises it and holds it at (0,0), but excludes the shade from placement preservation because isIcon returns true for every minimized window. The shade moves to (0,0) even though it had a cascade position to preserve.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/layout/desktop/layout.ts
- size: design
- cause: implicit-position predicate uses icon eligibility instead of actual placement
- confidence: sure

## A nested desktop can draw two restore controls for one iconified window
- where: src/layout/desktop/layout.ts:132 (composeDesktop)
- scenario: Wrap a desktop with no inner strategy in another desktop configured with minimize 'icon' and controls ['minimize'] using flat options. The inner desktop receives the projected item still marked minimized and renders its own restore button on its shade fallback. The outer desktop forwards that button with a scoped id, then adds its own icon restore button for the same item. Both buttons are exposed for the same action when there should be one restore target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forwarded minimize control survives synthesis of an outer restore control
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 7 findings, files read: 8 -->
