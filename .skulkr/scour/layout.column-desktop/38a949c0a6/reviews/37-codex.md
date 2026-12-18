## Inherited properties are read as rectangle coordinates
- where: src/layout/channel-rects.ts:28 (mapChannelRects)
- scenario: A custom strategy declares an optional rectangle with width channel `constructor` and supplies only the other three channels for one child in a plain object. The mapper reads the inherited Object constructor as the width and transforms the entry. The incomplete rectangle should leave the supplied channels intact.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: geometry reads include inherited properties
- confidence: sure

## Shared rectangle keys silently corrupt one rectangle after projection
- where: src/layout/channel-rects.ts:48 (mapChannelRects)
- scenario: A custom strategy publishes two left-aligned rectangles using one x channel for both. A width-sensitive transform such as horizontal reflection maps widths 20 and 60 from x=0 to x=180 and x=140 respectively in a 200px frame. Both rectangles then read x=140. The declarations typecheck, but the channel representation has no way to return both projected coordinates.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: design
- cause: one output channel represents two independently transformed coordinates
- confidence: sure

## Warp reports supported flat custom options as unknown
- where: src/layout/config-check.ts:297 (inheritSharedFlatFields)
- scenario: Wrap a custom strategy with no configSpec that reads a flat `gutter` option in desktop, then apply Warp. Layout still forwards `gutter: 12` to the custom strategy. The copied config spec loses the exemption for unknown flat inner options and diagnoses this working option as unknown.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: spec copy omits the untyped flat inner marker
- confidence: sure

## Title controls can cover the entire top resize handle
- where: src/layout/desktop-controls.ts:247 (controlAffordances)
- scenario: Give a 32×100 window `handleSize: 8`, `edgeSize: 8`, `resizable: ['n']`, and the four supported controls, with title dragging off. The north resize handle occupies the full 32×8 title band. The fallback packs four 8×8 buttons into exactly that rectangle. React gives click controls hit priority over resize handles, so every point in the handle hits a button and the only enabled resize edge cannot be dragged.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts, src/layout/desktop/layout.ts
- size: function
- cause: fallback allows controls to consume an entire active resize handle
- confidence: sure

## Nonpositive column pocket dimensions silently disable pocket packing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: Set `pocket: { w: 80, h: 0 }` while arranging a desktop at a size where a measured region has collapsed to zero height. The config checker accepts both dimensions and emits no diagnostic, then `packPocketSize` rejects the pocket and the supposedly diverted items go into the main masonry flow.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: pocket schema accepts dimensions the runtime rejects
- confidence: sure

## Flat inner conflicts are evaluated against the outer strategy schema
- where: src/layout/config-check.ts:444 (checkKeys)
- scenario: A custom desktop icon strategy uses the flat options `drag: 'elastic'` and `snap: true`, declares both valid in its own spec, and declares them mutually exclusive. Desktop also declares `drag` with its own allowed values. The checker warns that desktop cannot use `'elastic'` but misses the inner strategy's conflict, even though the inner strategy receives both settings and can use either one alone.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: conflicts retain a flat bag scope but lose their originating schema
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 6 findings, files read: 6 -->
