## Mirroring a strip seam leaves its pointer overshoot distances reversed
- where: src/layout/desktop/mirror.ts:70 (flipAffordance)
- scenario: Use a warped resizable strip with an overshoot action as a right-origin desktop's icon layer, with two ordinary icons of unequal widths. Warp supplies buryTravel for its mapped seam. The displayed seam swaps its min and max candidates and bounds, but its pointer travel still uses the original min and max distances. A fast drag toward the nearer displayed end can lose the overshoot that should arm the action, or use the shorter distance when dragging toward the farther end. The React affordance reads buryTravel.min/max by the screen delta's sign.
- evidence: read
- severity: medium
- size: line
- cause: unreflected buryTravel
- confidence: sure

## A trailing-edge resize can move the opposite edge of a move-locked window
- where: src/layout/desktop/dispatch.ts:141 (resizeWindow)
- scenario: In a 400px desktop with clamp: 'all', put a 100px window at x: 400 and lock move. It is displayed at x: 300. Drag its east handle 50px left. Dispatch targets width 50 at x: 300, but retains the requested x: 400 and the next layout moves the window to x: 350. Its east handle stays at 400 and its west edge moves 50px. The advertised resize should respect both the anchored west edge and the move lock, or expose a bound that refuses this step.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: resize limits ignore reclamping of the locked origin
- confidence: sure

## A requested straight resize edge disappears on short or narrow windows
- where: src/layout/desktop/resize.ts:107 (edgeRect)
- scenario: With resizable: true and default edgeSize 6, place a 100×24px tool window. The two corners on each vertical side each reserve 12px, so both straight west and east handles are omitted, including their single-axis keyboard controls. The corners still work and lock neither axis, but the explicitly enabled straight edges should remain reachable. A 24px-wide narrow window with drag off loses its straight north and south handles for the same reason.
- evidence: read
- severity: low
- size: function
- cause: corner hit regions consume the entire edge
- confidence: sure

## Minimizing to an icon moves later move-locked cascaded windows
- where: src/layout/desktop/dispatch.ts:236 (dispatchDesktop)
- scenario: Use a shelf icon layer, minimize: 'icon', and two unpositioned windows A and B. With B move-locked, click A's minimize control. A leaves the cascade and B jumps from (24, 24) to (0, 0). Restoring A can shift a locked window in the other direction. Unlike drag, resize, and zoom, the minimize path writes the toggle without holding the positions that the change displaces.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: minimize bypasses cascade preservation across layer changes
- confidence: sure

## Raising a shaded window can move it despite its move lock
- where: src/layout/desktop/strategy.ts:165 (hasImplicitPosition)
- scenario: Use desktopStrategy() without an icon layer, minimize: 'icon', and two cascaded windows. Minimize A so it shades in its cascade slot, lock its move axis, then call store.raise(A) while a ContainerHost is attached. The host preserves implicit positions across raises, but the hook classifies A as an icon and omits it. A moves to the later cascade slot. The same misclassification applies to a shade produced when the icon layer rejects a minimized window.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/layout-types.ts
- size: design
- cause: implicit-position check uses icon eligibility instead of actual placement
- confidence: sure

## A nested desktop can expose two restore buttons for one icon
- where: src/layout/desktop/layout.ts:117 (composeDesktop)
- scenario: Use desktopStrategy(desktopStrategy()) with outer minimize: 'icon' and controls: ['minimize'] on both levels. Minimize a window. The inner desktop shades the projected icon and emits its own restore button, which the outer desktop forwards as inner:desktop:minimize:<id>. The outer desktop also emits desktop:minimize:<id> across the icon. Both buttons toggle the same placement flag and remain separate keyboard and accessibility targets.
- evidence: read
- severity: low
- size: line
- cause: projected restore control is forwarded and regenerated
- confidence: sure

## Mirroring coincident strip seams leaves their grab origin on the wrong side
- where: src/layout/desktop/mirror.ts:59 (flipAffordance)
- scenario: Use a right-origin desktop around a resizable horizontal strip of explicit icons. Resize a middle icon to zero so the strip splits two coincident seams into separate hit regions. The rectangles swap sides in the mirror but the seamSlice indices stay put. React uses the indices both to pad each slice outward and to recover the common seam center. Padding instead expands into the neighboring handle and pointer dispatch subtracts a grab offset formed from the wrong center.
- evidence: read
- severity: medium
- size: line
- cause: seam slice index is not reflected with the rectangle
- confidence: sure

## Iconifying a collapsed empty container discards its collapse extent
- where: src/layout/desktop/place.ts:59 (layers)
- scenario: Wrap a horizontal strip in a desktop with minimize: 'icon'. Use the documented store collapse policy to collapse an empty child container to a 24px rail, and mark that child minimized. The host supplies collapse.extent: 24 and the inner strip normally gives it priority, but the projection creates a fresh item without collapse. The strip treats the result as an ordinary 64px content-sized icon. Explicit icons retain the collapse extent under the same inner strategy.
- evidence: read
- severity: low
- size: line
- cause: icon projection drops the policy result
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

<!-- done: 8 findings, files read: 8 -->
