## Shading a clamped zoomed window can overwrite its pre-zoom geometry
- where: src/layout/desktop-controls.ts:193 (zoomOf)
- scenario: Use a 400×300 desktop with clamp 'all', drag enabled, minimize and zoom controls, and a window capped at 100px tall. Zoom the window, turn on its resize lock, drag it down to y=170 (which updates the zoom record), turn the lock off, and shrink the desktop to 400×200. The zoomed window displays at y=100. Minimizing creates a shade-position record and temporarily writes y=100 to prevent the shade jumping to its stored y=170. zoomOf compares the temporary y directly to the zoom record's y=170, so the shade shows Zoom instead of Restore Size. Pressing it overwrites the pre-zoom record with the zoomed size. A position held by the library solely for the shade should preserve the zoom record and allow the original size to be restored.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom ownership compares the temporary shade position to the saved zoom position
- confidence: sure

## Restoring a shade can permanently take its window out of the cascade
- where: src/layout/desktop-controls.ts:361 (dispatchControl)
- scenario: In a 400×300 desktop with wrap enabled and the default 24px cascade, open an 80px-high window and then a 290px-high window, both with implicit positions. The second wraps to (0, 0). Minimizing it would put its 28px shade at (24, 24), so the library temporarily writes x=0 and y=0 to hold the shade. Restore the shade and enlarge the desktop to 400×350. The window stays at (0, 0) instead of returning to its implicit slot at (24, 24). The hold records a prior position only for windows with two explicit coordinates, so Restore cannot undo the position it wrote for this window.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: design
- cause: shade records cannot represent implicit or partially stored positions
- confidence: sure

## Config checking misses misspelled getter names on supported option objects
- where: src/layout/config-check.ts:426 (checkKeys)
- scenario: Put an instance of a class with getters cols returning 2 and columWidth returning 80 under desktopStrategy(columnStrategy)'s inner config. Class-backed options and declared getters are supported, so the checker reads cols and the layout uses two columns. The checker returns no problems for the misspelled columWidth because the inherited getter is absent from Object.keys(config) and from the schema. An own field with the same spelling gets a typo diagnostic.
- evidence: read
- severity: low
- fix: src/layout/config-check.test.ts
- size: function
- cause: known fields use prototype lookup but unknown field detection only enumerates own keys
- confidence: sure

## Empty lists silently bypass conflicts inside opaque config objects
- where: src/layout/config-check.ts:258 (hasValidValue)
- scenario: A custom strategy declares filters as an opaque object and autoFilter as a boolean, with filters.tags and autoFilter mutually exclusive. Its explicit tags list selects exactly those tags, so an empty list selects none. checkStrategyConfig reports a conflict for { filters: { tags: ['news'] }, autoFilter: true } but reports none for { filters: { tags: [] }, autoFilter: true }, even though both selection modes are still configured. The special meaning of an empty list in a grid tracks spec is imposed on opaque fields the custom strategy interprets itself.
- evidence: read
- severity: low
- fix: src/layout/config-check.test.ts
- size: line
- cause: opaque config paths apply an undocumented non-empty list requirement
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
