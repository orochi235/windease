## An over-capacity container refuses a split that reduces its child count
- where: src/dnd/acceptsConfig.ts:57 (acceptsConfigAdmits)
- scenario: A host lowers a row's accepts.max to two while it still has four visible panes. Reordering one of the four is allowed, but dragging it to a sibling's split band is refused even when the split replaces the sibling with a group and reduces the row to three visible children. The cap permits existing over-capacity rows to rearrange, so the rearrangement that frees a slot should also pass.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: capacity exemption keyed to the drop form instead of the change in child count
- confidence: sure

## A minimized desktop window skips docking cleanup when dropped into a tear-enabled stack
- where: src/dnd/DragEngine/tree.ts:166 (sourceFloatStrategy)
- scenario: Tear a tab to a desktop with an inner icon layout and `minimize: 'icon'`, minimize it, then drag the icon into a stack with `tear: 'float'` using an insert drop. The desktop's `floats` predicate returns false for the minimized icon even though it retains the tear's x/y and size record. The insert takes the plain move path and carries the float metadata and the temporary preferred size into the stack. Docking should clear the float coordinates and restore the tab's prior preferred size. The store's stack operation already considers retained metadata when deciding whether to dock.
- evidence: read
- severity: medium
- size: function
- cause: tests current float classification without checking retained float metadata
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 2 findings, files read: 18 -->
