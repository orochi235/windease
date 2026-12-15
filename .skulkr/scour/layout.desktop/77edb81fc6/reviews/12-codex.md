## A move-locked window can change position when resized from its east or south edge
- where: src/layout/desktop/dispatch.ts:133 (resizeWindow)
- scenario: In a 400px-wide desktop with clamp 'all', place a 100px-wide move-locked window at stored x=400. It displays at x=300. Drag its east edge 20px left. The resize writes width 80 and leaves stored x alone, so the next layout displays it at x=320 and its east edge stays at 400. The allowed east resize should hold the displayed west edge while moving the east edge, or be bounded if those coordinates cannot be maintained.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: resize range ignores the clamp's effect on a locked origin
- confidence: sure

## Zooming a cascaded window shifts move-locked peers
- where: src/layout/desktop/dispatch.ts:219 (dispatchDesktop)
- scenario: With zoom controls, two windows without saved coordinates occupy (0,0) and (24,24). Lock the second window's move axis and zoom the first. The zoom saves explicit coordinates on the first, freeing its cascade slot and moving the locked second window to (0,0). The second window should retain its position, as it does when the first is moved out of the cascade by a title drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control proposals bypass cascade holds
- confidence: sure

## A pinned back window prevents the front window from dropping behind any peer
- where: src/layout/desktop/dispatch.ts:184 (dispatchDesktop)
- scenario: Put three windows on the same layer in order A, B, C and pin A at index 0. Click C's depth control. The backward scan falls off the beginning of childOrder, so the click does nothing. C can go behind B at index 1 while A keeps its held slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pin scan has no fallback to the nearest attainable slot
- confidence: sure

## A wrapped resize can move a locked window and its locked neighbors
- where: src/layout/desktop/dispatch.ts:73 (withCascadeHolds)
- scenario: In a 300px-wide desktop with wrap enabled, cascade three windows A, B, C. Give A and C width 100, B width 290, and lock B and C against moving. B wraps to (0,0) and C takes (24,24). Resize B from its east edge to width 270. B now fits at (24,24), C goes to (48,48), and both locked positions change. The resize should preserve both positions or stop at a width that can preserve them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascade holds only run when a proposal supplies both coordinates
- confidence: sure

## A rejected controlled drag still changes other windows' positions
- where: src/layout/desktop/dispatch.ts:81 (withCascadeHolds)
- scenario: Cascade A, B, C at (0,0), (24,24), and (48,48). Register a placement control on A that declines the proposed move and lock B against moving. Drag A. The uncontrolled hold writes explicit (24,24) to B before the host receives A's proposal. A stays in the cascade, B leaves it, and C moves to (24,24), overlapping B. Declining A's move should leave the cascade intact.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: dependent placement proposals commit separately from the controlled move
- confidence: sure

## Move-locked title bands still offer a keyboard and pointer move control
- where: src/layout/desktop/layout.ts:149 (composeDesktop)
- scenario: Enable desktop title dragging and set one window's lock.move. Its title band is still rendered as a focusable move handle with arrow-key shortcuts and a grab cursor. Dispatch refuses every move on that handle. The window should have no title move affordance while its move lock is set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: title affordance generation ignores the move lock
- confidence: sure

## Flat desktop options pass incompatible values into the icon grid
- where: src/layout/desktop/layout.ts:54 (desktopGeometry)
- scenario: Wrap gridStrategy and set flat desktop config to resizable: ['e'] with two icons. The array enables grid track resize handles because the grid's boolean check treats the array as true. Likewise desktop overflowMode: 'clip' changes the grid's default squeeze geometry by making it honor minimum track sizes, even though 'clip' only controls what the desktop reports and is outside the grid's supported modes. The icon layer should receive only values its flat options support.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/inner-config.ts
- size: function
- cause: flat forwarding passes desktop-only values under shared option names
- confidence: sure

## A stale title band still moves a window after its drag override disables movement
- where: src/layout/desktop/dispatch.ts:234 (dispatchDesktop)
- scenario: Enable desktop dragging with a throttled store, then set a window's placement.drag to false while its title handle is still published. Drag the existing handle before publication catches up. Desktop dispatch reads the window's current placement but uses the old affordance alone to decide which axes can move, so the disabled window moves. The fresh drag setting should stop the move or constrain it to the newly selected axis.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: dispatch takes drag permissions from the published handle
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
