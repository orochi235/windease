## Tearing into a preview-displaced container offsets the floating pane from the cursor
- where: src/dnd/DragEngine/targets.ts:343 (candidateFor)
- scenario: In the displaced desktop tear setup in src/dnd/DragEngine.displaced.test.ts, the desktop's frame starts at screen y=100 during the preview, and the pointer at y=110 maps to the hit point y=210 in that frame. Hit testing and the intent resolver use y=210. The tear instead carries y=110 into tearInputAt, which subtracts the drawn frame origin and stores desktop placement y=10. The matching position is y=110 in the desktop's layout coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tear candidate uses the unmapped pointer
- confidence: sure

## A displaced target with clips loses its documented default frame
- where: src/dnd/DragEngine/targets.ts:184 (displacedFrame)
- scenario: A nested target supplies bounds and a clip list, leaving frame unset as DropTarget permits. With bounds y=100–200, an empty clip list and a parent preview that moves the child down 100px, a pointer at y=40 maps to y=140 and should still hit the nested target. The displaced hit path sees no frame and skips the nested target, although the documented default frame is its bounds.
- evidence: read
- severity: low
- fix:
- size: line
- cause: displaced hit testing requires an optional frame
- confidence: sure

## A hand-set docking preview reuses a refusal after locks are suspended
- where: src/dnd/hand-preview.ts:102 (tryHandPreview)
- scenario: Float a tab with an explicit tear size that replaces its preferred size, set the tab's resize lock, then ask a tear-enabled stack's ContainerHost to preview docking that tab. The dock trial refuses to restore the old preferred size under the resize lock. Read the same host layout inside `store.withLocksSuspended` without changing the tree. The host recomputes layout, but the hand-preview cache returns the old refusal because the plan and store version are unchanged. A fresh trial can dock and restore the size under the suspended locks. Running these reads in reverse order can reuse the successful dock with locks active.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hand-preview cache key omits lock suspension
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
src/dnd/paneLayer.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts
<!-- done: 3 findings, files read: 19 -->
