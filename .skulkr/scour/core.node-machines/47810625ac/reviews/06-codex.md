## Keyboard transfers omit the dragged pane's measured size from acceptance
- where: src/move.ts:86 (resolveMove), src/move.ts:114 (applyMove)
- scenario: Register a drop policy that accepts a content-sized pane only if its measured width fits the destination. The pointer path supplies the source pane's measured width through naturalSizeOf. The keyboard path runs the same policy with natural missing, so Shift+Arrow can refuse the pane that a pointer drop accepts, or admit it if missing measurements are treated as a fallback.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/dnd/DragController.ts
- size: function
- cause: keyboard acceptance never supplies the measurement reader
- confidence: sure

## Directional reorder can get stuck immediately after a pinned sibling
- where: src/move.ts:78 (resolveMove)
- scenario: In a horizontal strip ordered A, pinned P, B, Shift+Right from A routes it past P, producing B, P, A. Shift+Left from A then targets P, but the same forward-first pin routing puts A straight back into its current slot. A free slot exists on the left and moving there would preserve P's index, yet the keyboard gesture cannot reverse the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin routing always searches forward from the target slot
- confidence: sure

## Transit subscribers see idle while a cross-parent move is between parents
- where: src/machines/transit.ts:16 (createTransitMachine)
- scenario: Subscribe to a pane's membership.transit and move it to another container. The store removes it from the old childOrder, sends settle to get out of releasing, then sends beginClaim. The subscriber sees an idle transition while membership still points to the old parent and the pane is absent from both child orders. The documented move sequence goes directly from releasing to claiming and reports idle only after attachment.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: claiming requires an intermediate settle
- confidence: sure

## The core entry point exposes a browser observer that reads window
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host imports observePixelRatio from the main entry point and subscribes in a browser. Core reads window.devicePixelRatio and installs matchMedia listeners from an unsuffixed core module. The observer belongs in a DOM adapter under the repository's DOM boundary.
- evidence: read
- severity: low
- fix: src/index.ts, src/pixel-ratio-dom.ts
- size: function
- cause: DOM observer implemented in core
- confidence: sure

## Dropping a declared tracks bag erases live track sizes the declaration never owned
- where: src/reconcile.ts:137 (configPatch)
- scenario: A grid declares tracks.rows only. The user resizes columns, writing tracks.cols to the live config. The host then removes its row-track override by omitting tracks. Reconciliation removes the entire bag and resets the user's column widths. It should delete the declared rows and retain the live columns, just as it does when the declared rows are edited.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested declarations are diffed only while their outer key stays present
- confidence: sure

## A declared pin can throw after its container loses a sibling
- where: src/reconcile.ts:70 (reconcilePinned)
- scenario: Render three panels with the retained panel declaring pinned={2}, then remove one of its siblings while keeping that prop. Store removal preserves the pin in the last available slot, now 1. A later reconciliation reasserts 2 and setPinned throws PinIndexError. Reconciliation needs to handle the temporarily unavailable slot as the child set shrinks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declared pin index is reapplied without checking current capacity
- confidence: sure

## Split preview inputs can also request a cell that the host discards
- where: src/layout-types.ts:331 (LayoutPreview)
- scenario: A host constructs a split preview with an existing insertion preview as its base, carrying over its cell along with the new split descriptor. This typechecks, and a custom strategy reading the type can expect the cell to be meaningful, but the layout adapter explicitly strips it for split previews. A split variant should reject cell and insertIndex, since it replaces the target's slot and neither field describes that operation.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: design
- cause: split and insertion share one permissive input shape
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 7 findings, files read: 12 -->
