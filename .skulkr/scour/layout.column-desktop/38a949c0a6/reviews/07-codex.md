## Dotted option names bypass conflict checks
- where: src/layout/config-check.ts:147 (hasValidValue)
- scenario: A custom strategy declares numeric options `'tile.width'` and `'tile.cols'` as literal config keys and marks them mutually exclusive. Passing both as own properties passes the field checks, then the conflict check looks for a nested `tile` object and emits no diagnostic.
- evidence: read
- severity: low
- fix:
- size: function
- cause: field validation and conflict lookup interpret dots differently
- confidence: sure

## Strategy config accepts non-plain objects as nested option bags
- where: src/layout/config-check.ts:134 (isPlainObject)
- scenario: A caller accidentally passes a Date as grid `cell` or desktop `inner`. The object check accepts it, and nested validation finds no enumerable keys to flag. Layout receives a value with no usable options and silently uses defaults instead of reporting the wrong type.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the plain-object predicate checks only null and arrays
- confidence: sure

## Zoom and restore discard a window's saved position while it is clamped
- where: src/layout/desktop-controls.ts:219 (dispatchControl)
- scenario: A window saved at x=500 with width 200 is opened on a 400px-wide desktop with `clamp: 'all'`. Layout temporarily shows it at x=200. Zoom it and restore it, then widen the desktop to 900px. The restored window stays at x=200 because zoom saved the displayed x as its prior x, whereas restoring the saved placement would return it to x=500 once there is room.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom records the clamped display position in place of the explicit saved position
- confidence: sure

## Column warns that justify is ignored when layout still uses it
- where: src/layout/column.ts:81 (columnStrategy.configConflicts)
- scenario: A responsive host uses `cols: 0` to fall back to the automatic count, a fallback covered by the column tests. With `columnWidth: 100`, `justify: 'end'`, and a 350px viewport, layout uses both options and starts the column grid at x=50. The checker nevertheless says that `cols` conflicts with `columnWidth` and that `justify` is ignored.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: conflict rules test numeric presence without testing whether the count selects the fixed branch
- confidence: sure

## A zoom round trip can move a cascaded sibling permanently
- where: src/layout/desktop-controls.ts:206 (dispatchControl)
- scenario: Start with two windows A and B with no explicit positions and the default 24px cascade. They show at (0,0) and (24,24). Zoom A and restore it. The restore writes explicit coordinates to A. Since explicit windows do not consume cascade slots, B stays at (0,0) underneath A even after the round trip. Restoring A's participation in the cascade would return B to its original slot.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: design
- cause: zoom restore preserves displayed coordinates but loses the window's cascade slot
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

The sixth listed path, `src/layout/desktop.ts`, is absent from the frozen commit. The implementation under `src/layout/desktop/` was read for call-site context.

<!-- done: 5 findings, files read: 5 -->
