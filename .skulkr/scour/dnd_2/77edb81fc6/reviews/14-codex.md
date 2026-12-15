## The core insertion-index module queries and measures DOM elements
- where: src/dnd/insertionIndex.ts:36 (childElementsForContainer, childRectsForContainer)
- scenario: A drop target resolving a pointer over a mounted Container calls this core helper → it queries descendants, reads DOM attributes, and measures their boxes from a core module. The DOM adapter should supply those measurements to the pure insertion-index code.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvesting and core index arithmetic share a module
- confidence: sure

## A lock set on the new split can leave an empty wrapper behind
- where: src/dnd/structuralDrop.ts:125 (wrapInPlace)
- scenario: Enable drop.wrap and use a synchronous node.registered listener to give each created split container lock.arrange, as the existing structural drop tests do for newly created containers. splitInto uses its prevalidated permissions and completes. wrapInPlace then registers and shows the empty wrapper, but reorderInParent throws under the new split's arrange lock. The drop leaves both the unwrapped source and an empty visible wrapper. The split and its configured wrapper should complete as one prevalidated operation.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: wrapper creation runs outside the split's prevalidated structural edit
- confidence: sure

## A resize lock added during a stack drop can strand floating placement on the tab
- where: src/dnd/structuralDrop.ts:27 (dropStack)
- scenario: Drop a floated pane with a saved prior fixed size onto a pane in a strip, with stackConfig.tear set to 'float'. A node.registered listener makes the incoming pane resize-locked once the new stack is created. The initial dock preflight passed, stackNodes moves the pane, and finish then throws when it tries to restore placement.size. The new tab keeps its floating placement and size record despite the dock. The prevalidated cleanup should finish with the stack edit.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/wrap.ts
- size: design
- cause: dock cleanup checks permissions again after reparenting
- confidence: sure

## An overridden inner split resolver can still cede its own split to an ancestor
- where: src/dnd/DragEngine/targets.ts:77 (hitTargetAt)
- scenario: A React stack cedes over its body when its built-in resolver gives an insert. Add a later registration for that stack with splits enabled and a custom getDropIntent that resolves a split at the same point. The merged registration retains the original cedes callback, which still asks its own built-in resolver. When the ancestor offers a split, the engine chooses the ancestor even though the effective inner resolver offered its own split.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: cession and landing consult different resolvers
- confidence: sure

## A target registered on a new element can scroll the previous element
- where: src/dnd/DragEngine/targets.ts:36 (mergedTarget)
- scenario: Register a scrolling Container for a node, then add a second registration for that id on a different element without a scroller, as when replacing a rendered view before cleaning up the old registration. Place the two elements side by side and drag near the new element's edge. The latest bounds win the hit, while the inherited scroll callback still uses the old element's scroll box. DragController already confines inherited clipping to registrations for the same element, but auto-scroll can move the old box while the new target owns the hover.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: scroll inheritance ignores the element that supplied the winning bounds
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 5 findings, files read: 14 -->
