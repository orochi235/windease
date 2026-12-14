## Depth toggle skips minimized windows that are visibly shaded
- where: src/layout/desktop/dispatch.ts:105 (dispatchDesktop)
- scenario: Configure a desktop with an icon strip capped at one item, fill its slot with an explicit icon, and minimize a window with a depth control. The window falls back to a visible shade with a depth button. Clicking that button does nothing because the depth handler still counts it as an icon. A visible peer's depth toggle also ignores the shade when choosing the front or back of its layer.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: depth dispatch uses provisional layer membership
- confidence: sure

## A narrow window can lose its only enabled resize handle
- where: src/layout/desktop/resize.ts:86 (edgeRect)
- scenario: Configure a 20px-wide, 40px-tall window with resizable set to ['n'] and edgeSize set to 6. Its top edge reserves 10px at each end for corners, leaving no north handle, although neither corner is enabled. The configured north resize has no hit target at all.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: straight edges reserve space for absent corners
- confidence: sure

## Resizing a move-locked clamped window moves its anchored edge
- where: src/layout/desktop/dispatch.ts:78 (resizeWindow)
- scenario: In a 400px-wide desktop with clamp set to 'all', place a move-locked 200px-wide window at stored x=350. It shows at x=200. Drag its east handle 50px left. Dispatch writes width 150 and keeps x=350, so the next layout moves the west edge to x=250 and leaves the east edge at x=400. The west edge should stay fixed, or the resize should be constrained while the move lock holds.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: clamped resize assumes it can persist the displayed anchor
- confidence: sure

## Corner-only resize policies leave keyboard users unable to resize
- where: src/layout/desktop/resize.ts:138 (resizeAffordances)
- scenario: Set resizable to ['se'] on a window large enough for its corner. The only emitted handle has kind resize-xy and carries neither bounds nor travel. The shared renderer gives it no tab stop even when affordance tab stops are enabled, and its key handler needs one of those fields to generate arrow-key drags.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: two-axis handles omit keyboard travel
- confidence: sure

## Mirrored diagonal handles show the cursor for the opposite diagonal
- where: src/layout/desktop/mirror.ts:50 (flipAffordance)
- scenario: Use an icon strategy that emits a northwest resize affordance with cursor 'nwse-resize', then set the desktop's iconFrom to 'top-right'. The handle appears at the northeast corner and the wrapper reflects its horizontal drag delta, but the cursor still indicates the northwest–southeast diagonal. A bottom-left mirror has the same mismatch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mirroring leaves directional cursors unchanged
- confidence: sure

## Icon previews forward the desktop index into a filtered item list
- where: src/layout/desktop/layout.ts:57 (desktopGeometry)
- scenario: Start with desktop children [window, icon A], then preview inserting icon B at desktop index 2. An inner strategy that uses the typed preview.insertIndex to mark its insertion position receives items [A, B] with index 2. It can mark a slot after B or index past the list. B actually occupies inner index 1, which is what the forwarded getDropPreview path computes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview index remains in desktop child order
- confidence: sure

## Flat icon-grid overflow settings produce false config diagnostics
- where: src/layout/desktop/strategy.ts:91 (desktopStrategy)
- scenario: Configure desktopStrategy(gridStrategy) with flat options cols: 2 and overflowMode: 'unplaced', using the supported flat form for the icon layer. The grid receives the option and unplaces rows as requested, but the desktop config checker reports that unplaced is invalid because the outer overflow enum replaces the grid enum in the flat schema.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: outer spec replaces colliding flat inner fields
- confidence: sure

## The public desktop config type rejects the documented nested icon options
- where: src/layout/desktop/config.ts:20 (DesktopConfig)
- scenario: Annotate a config literal for desktopStrategy(shelfStrategy) as DesktopConfig, or validate it with satisfies DesktopConfig. The documented nested value inner: { gap: 4, padding: 4 } fails excess-property checking even though the desktop reads it and its strategy config schema accepts it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: nested options absent from the exported interface
- confidence: sure

## Dragging on one axis overwrites the saved coordinate on the other axis
- where: src/layout/desktop/dispatch.ts:164 (dispatchDesktop)
- scenario: Give a 100px-tall window drag: 'x', clamp: 'all', and saved y=350, then shrink the viewport to 300px tall. The window shows at y=200. Drag horizontally and then enlarge the viewport to 500px. The window stays at y=200 because the horizontal drag saved the displayed y. Its saved y=350 should survive a horizontal-only gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis restriction filters deltas but writes both coordinates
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

<!-- done: 9 findings, files read: 8 -->
