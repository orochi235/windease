## A shaded fallback window's depth button does nothing
- where: src/layout/desktop/dispatch.ts:105 (dispatchDesktop)
- scenario: Use an icon grid with one occupied cell, minimize a second window with depth controls enabled, and leave another window open in its layer. The minimized window cannot get an icon slot, so desktop draws its shaded title bar and depth button. Clicking the button returns early because the pre-layout split still classifies the window as an icon. The shaded window should switch depth among its visible peers. Unplaced non-icon windows can also enter the same peer calculation and change which visible window is treated as frontmost.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: depth dispatch uses candidate windows instead of placed windows
- confidence: sure

## Small windows lose explicitly enabled resize edges
- where: src/layout/desktop/resize.ts:89 (edgeRect)
- scenario: A 24px-wide tool window with resizable: ['n'] and default 6px edges emits no north handle. edgeRect reserves two 12px corner regions even though neither corner is enabled. The requested edge should remain usable. The same failure applies to east and west edges on short windows.
- evidence: read
- severity: medium
- size: function
- cause: edge geometry reserves space for absent corners
- confidence: sure

## One shaded fallback makes desktop layout quadratic in the open window count
- where: src/layout/desktop/layout.ts:76 (desktopGeometry)
- scenario: Fill a capped icon grid, then minimize one more window. From then on each layout scans the windows array separately for almost every open window while merging the shade back into item order. Moving or resizing windows repeats those scans. The merge can preserve the same ordering with one membership lookup per item.
- evidence: read
- severity: low
- size: line
- cause: array membership scan inside an item filter
- confidence: sure

## The front window cannot move behind a pinned peer even when a slot is available
- where: src/layout/desktop/dispatch.ts:122 (dispatchDesktop)
- scenario: Child order is [utility, B, A], with utility in the top layer, B pinned at index 1, and A frontmost in the normal layer. Clicking A's depth control requests index 1. The pin resolver searches forward from there and leaves A at index 2. Moving A to index 0 would send it behind B while keeping B pinned and the utility above both.
- evidence: read
- severity: medium
- size: function
- cause: back target uses a held slot with forward-biased pin resolution
- confidence: sure

## Resizing one axis can erase the saved position on the other axis
- where: src/layout/desktop/dispatch.ts:76 (resizeWindow)
- scenario: Open a 100×100 window saved at (30, 400) in a 300×300 desktop with clamp: 'all'. It displays at (30, 200). Shrink it 20px from the east edge. The resize writes y: 200 even though the vertical extent and displayed vertical position did not change. Enlarging the desktop to 600px tall then leaves the window at y: 200 instead of recovering its saved y: 400.
- evidence: read
- severity: medium
- size: function
- cause: resize commits both clamped coordinates when either axis changes
- confidence: sure

## DesktopConfig rejects the documented nested icon configuration
- where: src/layout/desktop/config.ts:20 (DesktopConfig)
- scenario: Type a shared preset as DesktopConfig using { minimize: 'icon', inner: { gap: 4 } }. TypeScript rejects inner as an unknown property even though desktopStrategy reads it and README documents that exact configuration shape. The same interface also omits the supported raise option.
- evidence: read
- severity: low
- size: design
- cause: public config interface omits supported properties
- confidence: sure

## A nested depth button raises its window before toggling depth
- where: src/layout/desktop/layout.ts:107 (composeDesktop)
- scenario: Wrap a desktop with depth controls in an outer desktop configured with raise: 'click' and minimize: 'icon', and minimize three windows into it. The inner desktop shades them and emits depth controls. The outer desktop prefixes those button IDs with inner:. Click the middle shade's depth button. ClickAffordance misses its desktop:depth: exemption and raises the shade first. The inner handler then sees it as the front shade and sends it to the back instead of bringing it to the front.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: raise exemption only recognizes unscoped affordance IDs
- confidence: sure

## A move lock disables the depth button although the window can still be raised
- where: src/layout/desktop/dispatch.ts:114 (dispatchDesktop)
- scenario: Give an unpinned desktop window lock.move and a depth button in an unlocked desktop with a second window. The visible button does nothing because depth dispatch checks lock.move and uses reorderInParent. The desktop's documented stacking rule lets move-locked windows change depth and uses pinning to hold their stack slot. store.raise already follows that rule.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: depth control uses the position-reorder permission for stacking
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
