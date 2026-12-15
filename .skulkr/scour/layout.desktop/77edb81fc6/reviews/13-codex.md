## Zooming a cascaded window moves a move-locked sibling
- where: src/layout/desktop/dispatch.ts:219 (dispatchDesktop)
- scenario: Open two windows in the default cascade with zoom controls, then set lock.move on the second window at (24,24). Zoom the first window. It acquires explicit coordinates and stops consuming a cascade slot, so the second window jumps to (0,0). Title drags and resizes preserve locked peers across this same removal from the cascade.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom proposals bypass cascade position holds
- confidence: sure

## Minimizing a cascaded window to an icon moves a move-locked sibling
- where: src/layout/desktop/dispatch.ts:219 (dispatchDesktop)
- scenario: Configure a shelf inner strategy with minimize-to-icon and two default cascaded windows. Lock the second window's movement and minimize the first. Moving the first into the icon layer removes its cascade slot and shifts the locked second window from (24,24) to (0,0).
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: minimize proposals bypass cascade position holds
- confidence: sure

## Resizing a clamped move-locked window moves its leading edge
- where: src/layout/desktop/dispatch.ts:128 (resizeWindow)
- scenario: In a 400px-wide desktop with clamp: 'all', a move-locked 100px-wide window saved at x=400 appears at x=300. Drag its east edge left by 20px. Dispatch writes w=80 while preserving the saved x, so layout reclamps the window to x=320 and its east edge stays at 400. The west edge should stay anchored while the east edge follows the drag, or the afforded travel should stop where that is impossible.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: resize travel ignores a locked origin's size-dependent clamp
- confidence: sure

## Toggling window depth can swap two desktop icons
- where: src/layout/desktop/dispatch.ts:188 (dispatchDesktop)
- scenario: Start with child order [back window, pinned icon, unpinned icon, front window] and a shelf icon layer. Click the back window's depth control. Reordering it to the front around the pin gives [unpinned icon, pinned icon, front window, back window]. The shelf now shows the icons in the opposite order even though the click only requests a change in the window layer.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: reordering through the whole child list compacts unpinned icons across pinned slots
- confidence: sure

## Repeated depth clicks can reuse the old stacking direction during throttled publication
- where: src/layout/desktop/strategy.ts:123 (desktopStrategy.dispatchAffordance)
- scenario: Configure store publication with notifyMs and dispatch two depth clicks on the same front window before publication catches up. The first click sends it to the back in truth, but the second still receives published items in their old order and tries to send it to the back again. The second click should bring the now-back window forward.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: depth derives its toggle direction from published child order
- confidence: sure

## Moving a cascaded window can move a controlled sibling whose position is locked
- where: src/layout/desktop/dispatch.ts:67 (withCascadeHolds)
- scenario: Put two windows in the cascade, set lock.move on the second, and register a placement control for it that commits on the host's next render. Drag the first window. Its explicit position takes effect immediately, but the coordinate hold for the second is only a callback. The second window jumps to the vacated cascade slot until the callback's update takes effect, and stays there if the host declines the update.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: required cascade holds are returned as independent placement proposals
- confidence: sure

## Resize hit areas can cover the entire title drag band
- where: src/layout/desktop/layout.ts:148 (composeDesktop)
- scenario: With drag and resizable enabled and the default React hit padding, shrink a window to 20px wide and leave it 80px tall. The two north corners cover the upper band, and the west and east hit targets each reach 10px inward and cover the rest of the band. Resize targets win over the title drag target at the same depth. The window still advertises title dragging, but there is no point in its title band where a pointer press starts a move.
- evidence: read
- severity: low
- fix: src/layout/desktop/resize.ts, src/react/affordances.tsx
- size: design
- cause: resize hit targets are expanded without preserving any title drag area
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
