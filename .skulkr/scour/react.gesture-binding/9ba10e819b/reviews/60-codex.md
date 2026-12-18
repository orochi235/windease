## Keyboard reveal can leave document listeners attached indefinitely
- where: src/react/RevealHandle.tsx:223 (revealAndFocus)
- scenario: Keyboard-reveal a hidden root containing a visible focus-capable node whose mount is deferred by Suspense. If the host replaces that content with a permanent error fallback without removing its logical node, no target is found and the document listeners, mutation observer and store subscription remain attached until another interaction or scope teardown.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending focus handoff has no terminal condition for a missing wrapper
- confidence: likely

## Editing a shadow stylesheet can leave workspace seam clipping stale
- where: src/react/Workspace.tsx:666 (Workspace)
- scenario: In a shadow tree, update an existing style element's text node to change an overflow frame's clip-path without changing box dimensions. The pane paints with the new clip while the seam keeps the old hit region until another refresh. The shadow observer only watches child lists and the character-data stylesheet observer only watches document.head.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stylesheet text observation omits shadow trees
- confidence: sure

## Workspace seams ignore clipping applied to the root box itself
- where: src/react/Workspace.tsx:371 (measure)
- scenario: Apply an inline clip-path inset to a WorkspaceRoot to mask its bottom half. The sibling seam remains visible and draggable beside the masked half. The measurement intersects clip paths on the workspace and intermediate ancestors but never reads the root box's own clip-path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip collection starts at the root's parent
- confidence: sure

## Click affordances ignore an explicit paint depth
- where: src/react/affordances.tsx:624 (ClickAffordance)
- scenario: A composed layout emits a click control with a paintDepth above a covering sibling and a rect.z below it. The button renders below the sibling and loses pointer hits, while drag and reveal controls honor paintDepth.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click renderer uses rect.z directly
- confidence: sure

## A pending keyboard reveal can focus the previous store after a Workspace store swap
- where: src/react/RevealHandle.tsx:162 (revealAndFocus)
- scenario: Use Workspace without FocusProvider, activate a reveal by keyboard, and swap Provider to another store before the old pane's wrapper mounts. Keep the Workspace mounted and reuse the same pane ID in the new store. The pending retry checks the old store's state and searches the retained Workspace DOM, so a newly mounted wrapper for the new store can trigger focus on the old store. The old reveal component unmounts, but the handoff is cancelled only by a focus-root binding when one exists.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx
- size: function
- cause: reveal retry has no workspace store binding
- confidence: likely

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 5 findings, files read: 9 -->
