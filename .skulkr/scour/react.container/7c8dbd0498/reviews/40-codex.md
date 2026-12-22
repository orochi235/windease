## Declarative Container keeps the JSX order after a successful drag reorder
- where: src/react/Container.tsx:349 (DeclarativePaint)
- scenario: Mount a declarative Container for a flow parent configured with reorder: true. Give it two Panel children in a flex row and call store.reorderInParent to move the second before the first. The store commits the new childOrder, but this layout scope publishes paint depth only. PresetShell reads flowOrder to set CSS order, so the row stays in JSX order after the reorder.
- evidence: read
- severity: medium
- size: function
- cause: missing flow order in declarative layout scope
- confidence: sure

## A hidden parent still displays its declarative Container's children
- where: src/react/Container.tsx:349 (DeclarativePaint)
- scenario: Render a standalone Container with JSX Panel children against an existing flow parent, then hide that parent through the store while leaving the Container mounted. The declarative branch still renders its box and children, whose preset shells check their own lifecycle. The parent is hidden but its subtree remains visible. A store-rendered Container for the same parent hides the subtree.
- evidence: read
- severity: medium
- size: function
- cause: declarative host ignores parent lifecycle
- confidence: sure

## A keyboard move announces success even when the window cannot move
- where: src/react/AffordanceHandle.tsx:545 (AffordanceHandle.onKeyDown)
- scenario: Focus a clamped desktop window's move handle at the left edge and press ArrowLeft as the first key. The live affordance passes the participant check, so accepted becomes true even though the clamped dispatch leaves the window where it was. The live region then announces its current coordinates as a move.
- evidence: read
- severity: low
- size: line
- cause: participant validity used as a movement result
- confidence: sure

## A move-handle raise can leave a drag active after its handle unmounts
- where: src/react/AffordanceHandle.tsx:504 (AffordanceHandle.onPointerDown)
- scenario: Press the title-band move handle of a lower desktop window under raise: 'click'. A placementChanged listener synchronously switches the container's affordances off with React flushSync. The unmount cleanup ends the pointer session while raiseOnPress is still running. The press handler then resumes and reports onActiveChange(true) for the detached handle. The surviving container can remain marked as resizing with no pointer release left to clear it.
- evidence: read
- severity: low
- size: line
- cause: press setup continues after synchronous teardown
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
