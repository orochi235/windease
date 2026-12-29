## Column's config checker flags a pocket that the layout uses
- where: src/layout/config-check.ts:477 (checkKeys)
- scenario: Pass a typed size instance such as `new Dimensions(80, 40)` with public numeric `w` and `h` fields as the column strategy's `pocket`. `packPocketSize` reads the two fields and enables pocket packing, while config checking reports that the supplied pocket is a non-plain object. The diagnostic and layout should agree on whether the pocket is usable.
- evidence: read
- severity: low
- fix: src/layout/column.ts, src/layout/pack.ts
- size: design
- cause: different object predicates for schema validation and pocket parsing
- confidence: sure

## A zero fixed-cell width makes config checking incorrectly flag grid orientation as ignored
- where: src/layout/config-check.ts:246 (hasValidValue)
- scenario: Configure a grid with `{ cell: { w: 0 }, orientation: 'tall' }`, for example when a host forwards a measured cell width before its element acquires a size. The checker says orientation is ignored because `cell.w` is set. The grid's `fixedCell` discards a zero width and the grid still uses `orientation`. A cell dimension the grid treats as unset should never act as a conflict blocker.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: opaque object leaves count as active whenever defined
- confidence: sure

## A continuing title drag loses its vertical grip after restoring a short window
- where: src/layout/desktop-controls.ts:411 (unzoomForDrag)
- scenario: Zoom a 150×12 window on a 400×300 desktop with a 22px handle and drag enabled. Grab the band at y=18, away from its controls. Move to y=50, then to y=51 after the restored geometry has rendered. The restore step uses the fraction 18/22 and puts the top at about 40.18, keeping the pointer inside the 12px band. On the next pointer event, `gripDelta` uses the old center-relative y offset of 7px against the new band's center of 6px. It snaps the window's top to 38, one pixel outside the pointer's reach, even though the pointer moved down. Both steps should preserve the same grip through the rest of the gesture.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: restore uses a fractional vertical grip while subsequent motion uses a fixed center offset
- confidence: sure

## Locked windows still offer an enabled Close control
- where: src/layout/desktop-controls.ts:101 (windowControls)
- scenario: Configure `controls: ['close']` on a desktop and set `lock.hide: true` on one visible window. Its title band still advertises an enabled pointer and keyboard Close action, but activating it always does nothing because `requestClose` refuses the request. The UI should suppress or disable the unavailable action, as it does for Zoom under a move or resize lock.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: close permissions are checked during dispatch only
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
