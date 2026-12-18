## Nested drop targets on inactive pages can still claim a headless hover
- where: src/dnd/DragEngine/tree.ts:48 (branchShown)
- scenario: Use a headless DragEngine with an assigned pageStrategy(stripStrategy) parent and register fixed bounds for a child container on page 0. Switch the parent to page 1 and drag over those bounds. The child remains lifecycle-visible and branchShown returns true without consulting the pager, so it can still claim and accept the drop. The current page should exclude the child from hit-testing and admission.
- evidence: read
- severity: medium
- size: function
- cause: visibility checks gated on an effective stack
- confidence: sure

## Split drops on a flow container miss tear docking into a new stack
- where: src/dnd/DragEngine/tree.ts:185 (splitDockingFrom)
- scenario: Drag a torn floating pane with a saved pre-float size onto the split band of a child in a flow-rendered container configured with drop.wrap for a stack with tear: 'float'. The hypothetical wrapper inherits the destination's render: 'flow', so effectiveStack skips it. The actual wrapper is created without that render hint. The split takes the generic cleanup path, which clears split sizes, instead of docking into the new stack and restoring the tab's size. The wrapper can also receive the pane's temporary floating size as its preferred size.
- evidence: read
- severity: medium
- size: function
- cause: hypothetical wrapper inherits destination render mode
- confidence: sure

## A hand preview silently drops competing placement options
- where: src/dnd/hand-preview.ts:40 (hoverFor)
- scenario: A caller composing a preview from its current insertion index or cell can add split and pass both to ContainerHost.setPreview. HostPreview accepts the combination, then hoverFor silently selects the split. A caller can likewise pass a cell and an insertion index, but the cell plan never uses the index. The documented alternatives should be mutually exclusive in the hand-preview request type.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/react/dnd/useDropPreview.ts
- size: design
- cause: mutually exclusive placement options modeled as independent fields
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

<!-- done: 3 findings, files read: 18 -->
