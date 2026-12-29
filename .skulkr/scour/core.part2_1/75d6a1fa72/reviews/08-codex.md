## Keyboard move admission drops the current drag context
- where: src/move.ts:123 (moveWorld)
- scenario: Mount a destination with an empty tray and a collapse policy that opens the tray for the current drag. Supply the live drag to the keyboard move and give the destination a canAccept that checks the tray's collapse extent. Navigation and live visibility use the supplied drag, but the prospective admission row uses the host's last layout drag. Before that host lays out the new drag, the policy receives the closed tray and can refuse a move it would accept once the host catches up.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: activeDrag omitted from the move world passed to reparentChecks
- confidence: sure

## A delayed keyboard move can commit to a different parent at the same index
- where: src/move.ts:294 (applyMove)
- scenario: Resolve a reparent onto the first child in B, then change B's hosted land hook inputs so it redirects the arriving pane to the first slot in C. If both parents admit the move, the slot check still sees 0 and commits to C, although the exposed plan said B at 0. A plan held for display or approval needs to refuse a changed destination.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: settlement check compares the index without its parent
- confidence: sure

## Move resolution can advertise a reorder its store-backed owner changes
- where: src/move.ts:219 (resolveMove)
- scenario: Use a store-backed child-order control that keeps a required pane first by rewriting the proposed same-parent order. Move that first pane right. The trial reports where the owner's actual order puts it, which can still be its original slot, but resolveMove reports the requested slot. Applying the plan then leaves that pane in place, or lands it in a different slot from the one advertised.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: reorder path discards the settled slot from the admission trial
- confidence: sure

## Config reconciliation can move a pager's live options into a bag it never reads
- where: src/reconcile.ts:164 (reconcileContainerConfig)
- scenario: Register pageStrategy(gridStrategy), declare a grid option under inner, then resize a grid column so the live inner bag also holds tracks.cols. Call the exported reconcileContainerConfig with a next declaration that drops inner and omit its optional scope argument. The unscoped path moves the live tracks to the outer config and deletes inner. The pager only reads grid options from inner, so the column loses its resized width even though the declaration never owned tracks.cols.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: optional reconciliation scope is not inferred from the container's registered strategy
- confidence: sure

## An explicit active drag can open a target for the move check while navigation still skips it
- where: src/move.ts:181 (resolveMove)
- scenario: In a headless keyboard binding, supply geometry with rectOf and pass the current drag through the explicit activeDrag option. Let that drag open an empty tray through collapsePolicy. The move's truth checks use the explicit drag, but resolveNavigation only reads geometry.activeDrag. It can skip the open tray and select a farther pane even when the provided rectangles put the tray directly next to the source.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: separate drag sources for navigation and move visibility
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts

<!-- done: 5 findings, files read: 8 -->
