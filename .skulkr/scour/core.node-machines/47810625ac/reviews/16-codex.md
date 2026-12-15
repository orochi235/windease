## Pixel-ratio observation reads browser globals from a core module
- where: src/pixel-ratio.ts:22 (observePixelRatio)
- scenario: A browser canvas host subscribes for backing-store updates → the core module reads window.devicePixelRatio and registers browser media-query listeners; this browser observation belongs in a DOM adapter under the stated core boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: design
- cause: browser observer housed in core
- confidence: sure

## A saved sibling move ignores the host's current reorder permission
- where: src/move.ts:172 (applyMove)
- scenario: Resolve a move in a flow zone using store order, then change the preset to JSX order while keeping the same siblings and slot → applying the saved plan still reorders, even when the host passes its current allowsSiblingReorder callback and that callback now refuses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: applyMove drops the sibling reorder callback
- confidence: sure

## A saved sibling move survives a pin change that reroutes the arrow
- where: src/move.ts:132 (resolveMove)
- scenario: With order [A, B, C] and B pinned at index 1, resolve a right-arrow move of A toward B → the plan records C at index 2. Unpin B without changing the order, then apply the plan → A still lands at index 2 even though the arrow now routes to index 1 and the documented pin-change guard should reject the plan.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder plan retains the routed slot but loses its navigation anchor
- confidence: sure

## A saved keyboard transfer can move a pane after it is hidden
- where: src/move.ts:201 (applyMove)
- scenario: Resolve a cross-container arrow move for a visible pane, then hide it before confirming the move → applyMove still reparents it when the destination is unchanged, whereas pointer acceptance rejects hidden sources and a fresh keyboard action cannot move the hidden pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: transfer revalidation checks membership but omits source lifecycle
- confidence: sure

## A saved sibling move can reorder toward a pane that has been hidden
- where: src/move.ts:179 (applyMove)
- scenario: Resolve Right from A toward visible sibling B, hide B without removing it from childOrder, then confirm the plan → A still reorders against B's slot. Cross-container application checks that its navigation anchor is still focusable, while sibling application accepts the stale destination.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sibling application validates index and pin only
- confidence: sure

## Move resolution offers transfers that cannot commit around a controlled ancestor
- where: src/move.ts:138 (resolveMove)
- scenario: Move the last pane out of an auto-pruning group whose parent has controlled child order, toward a pane in another root → resolveMove returns a transfer and enables a menu command, but applyMove refuses because pruning would rewrite the controlled ancestor. The supplied orderControlFor is ignored during resolution.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: controlled departure guard exists only at application
- confidence: sure

## A retained nested option can shadow a new flat config declaration
- where: src/reconcile.ts:132 (configPatch)
- scenario: A floating grid starts with { inner: { resizable: true } } and a seam resize writes inner.tracks. The host switches to the supported flat declaration { resizable: true, cols: 3 } → reconciliation removes inner.resizable but keeps inner.tracks, leaving inner present. Floating then forwards only the nested bag and the newly declared resizable and cols settings never reach the grid.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: design
- cause: nested merge preserves an option bag that still selects the old config form
- confidence: sure

## The strategy documentation promises a container flag missing from its input type
- where: src/layout-types.ts:68 (LayoutItem)
- scenario: A consumer implements a custom strategy that follows docs/concepts.md and checks item.isContainer to recognize a nested group → TypeScript rejects the property, and the normal adapter never emits it. Only the separately documented selector projection LayoutNode carries the flag.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: concepts text describes the selector flag as strategy input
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

<!-- done: 8 findings, files read: 12 -->
