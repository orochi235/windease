## Nested class-based options produce a misleading conflict diagnosis
- where: src/layout/config-check.ts:199 (hasValidValue)
- scenario: A desktop wrapping column receives flat cols and columnWidth plus inner: new ColumnOptions(), where the class has an ordinary own cols field. innerConfig selects the instance, so both flat keys are ignored. The checker rejects the instance itself and reports the flat keys as mutually exclusive, even though they never reach column's layout.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: function
- cause: nested bag acceptance differs between validation and layout
- confidence: sure

## Title controls disappear when a bottom corner leaves usable space beside it
- where: src/layout/desktop-controls.ts:177 (controlAffordances)
- scenario: A 120-by-12 desktop window has a Close control and north and southwest resize handles with edgeSize 6. The north handle occupies the upper 6 pixels and the southwest corner occupies the bottom-left 6-by-6 square. The control calculation deducts the corner height across the full width, sees no band below the north edge, and emits no Close button. A 6-pixel square fits at the bottom-right without overlapping either resize handle.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: a bottom corner is treated as a full-width bottom edge
- confidence: sure

## Resize hit padding can cover the entire title-band drag slot
- where: src/layout/desktop-controls.ts:178 (controlAffordances)
- scenario: A 40-pixel-wide desktop window has drag enabled, four controls at the end, and west and east resize handles with edgeSize 12. The controls take four of the five 3.2-pixel slots between the edges. The remaining title-band strip spans x=12 to x=15.2. With the default 4-pixel hit padding, the west resize handle catches pointer presses up to x=16. A press anywhere inside the title band therefore starts resizing or hits a button, leaving the window without a pointer drag target in its band.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts, src/react/affordance-hit.ts, src/react/affordances.tsx
- size: design
- cause: the drag slot accounts for visual edges only
- confidence: sure

## Files read

src/layout/capacity.ts  
src/layout/cell-packer.ts  
src/layout/column.ts  
src/layout/config-check.ts  
src/layout/desktop-controls.ts

The listed path `src/layout/desktop.ts` is absent at the frozen commit. The desktop implementation is under `src/layout/desktop/`.

<!-- done: 3 findings, files read: 5 -->
