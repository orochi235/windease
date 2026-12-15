## Changing the view leaves a stationary pointer in the old layout coordinates
- where: src/container-host/host.ts:159 (ContainerHost.setView)
- scenario: Move the mouse over a pointer-sensitive layout, then zoom or pan the rendered container while the mouse remains over it. The host republishes the view but keeps feeding the strategy the point measured under the old transform until a move or scroll event arrives. The pointer-sensitive layout should follow the point under the stationary cursor after the transform.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts, src/react/useContainerLayout.ts
- size: function
- cause: view changes do not refresh the cached DOM pointer projection
- confidence: sure

## Fast grid previews keep groups that the drop prunes or dissolves
- where: src/container-host/compute.ts:95 (compute)
- scenario: A grid contains an auto-pruning group with one remaining panel alongside another grid child. Drag that last panel into a free cell of the enclosing grid. The fast preview adds the panel while still allocating a cell to its old group, which disappears on commit. The slow path projects departures and removes the group before packing. The target-dissolution check only covers the grid itself disappearing.
- evidence: read
- severity: medium
- size: function
- cause: fast preview skips structural departure projection
- confidence: sure

## Preview equality drops changes to displacement priority
- where: src/container-host/inputs.ts:76 (setPreview)
- scenario: A host updates a compact grid's displacing drop preview from priority 1 to priority 3 for the same row, column and cursor. With an incumbent in that cell at priority 2, the previous preview packs the incumbent first, while the new preview should place the source first. The host retains the old preview and keeps using the old priority even on later layout runs.
- evidence: read
- severity: medium
- size: line
- cause: omitted LayoutCell.priority in preview comparison
- confidence: sure

## A multi-pane resize can throw after writing only its first pane
- where: src/container-host/placement.ts:139 (applyPlacements)
- scenario: Drag a strip seam that proposes new extents for two panes. An app's synchronous node.placementChanged listener closes the second pane in response to the first write. The host still calls patchPlacement on the closed pane and throws after committing the first size. If the listener moves the pane instead, the host applies an extent computed for the old parent to the new parent.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: design
- cause: per-pane events run between writes validated against the original membership
- confidence: sure

## A lock set at transaction begin does not stop a pending seam resize
- where: src/container-host/placement.ts:139 (applyPlacements)
- scenario: A host switches a strip to read-only in a synchronous transaction.begin listener, setting the parent's arrange lock or a pane's resize lock. Dragging a seam that writes two extents still writes both because the resize preflight ran before the event and the patch loop forces the writes. The resize should honor the lock in effect before its first write.
- evidence: read
- severity: medium
- size: function
- cause: preflight precedes transaction.begin and writes bypass lock checks
- confidence: sure

## Flow containers still execute hidden strategy commands
- where: src/container-host/strategy-calls.ts:148 (command)
- scenario: Change an assigned-page container to flow while it retains a measured viewport and send the same next-page shortcut. The page strategy still changes persisted state even though flow currently owns its arrangement and suppresses strategy layout and affordance dispatch. Switching back to placed mode unexpectedly shows a different page.
- evidence: read
- severity: medium
- size: line
- cause: command path omits the flow-mode guard
- confidence: sure

## Consecutive desktop drag deltas overwrite one another under notification throttling
- where: src/container-host/strategy-calls.ts:103 (dispatchAffordance)
- scenario: With notifyMs set to 100, dispatch two 10px title-bar moves for a non-quantized desktop window before its placement publishes. Both dispatches rebuild the affordance from the same published window position. The second proposes the same position as the first, so truth advances 10px instead of 20px even though the strategy receives per-event deltas.
- evidence: read
- severity: high
- fix: src/container-host/state.ts, src/layout-node-adapter.ts
- size: function
- cause: mutation path computes geometry from published children instead of truth
- confidence: sure

## An attached flow host runs the dormant strategy's landing hook
- where: src/container-host/strategy-calls.ts:170 (land)
- scenario: Keep a ContainerHost attached when its assigned-page container switches to CSS flow. Move a pane into the container. The dormant page strategy rewrites the pane's placement.page to the last selected page even though the container is using flow and its strategy should be bypassed.
- evidence: read
- severity: medium
- size: line
- cause: landing path ignores the render mode
- confidence: sure

## The natural size misses chrome changes inherited from an ancestor theme
- where: src/container-host/dom.ts:112 (observeNatural)
- scenario: A content-sized pane has fixed-size intrinsic content and a shell sized by the layout. Change an ancestor's theme class to increase the shell's padding. The shell's explicit border-box extent and the intrinsic content box both stay the same. The observers watch those dimensions and mutations to the shell's own attributes, so the reported content-plus-padding measurement stays at the old size.
- evidence: read
- severity: medium
- size: function
- cause: observation misses style changes that alter the shell's content box without resizing the border box
- confidence: likely

## A departure hook can still mutate strategy state after host destruction
- where: src/container-host/wire.ts:122 (wire)
- scenario: Before creating a host, register a node.moved listener that destroys it when its window moves out. The emitter snapshots its listeners, so the now-unsubscribed host callback still runs later in the same emission and invokes depart, changing the old parent's persisted strategy state after the host was destroyed.
- evidence: read
- severity: low
- size: line
- cause: departure callback does not check whether its wiring is still active
- confidence: sure

## A pane that becomes controlled at transaction begin is still written directly
- where: src/container-host/placement.ts:153 (applyPlacements)
- scenario: A synchronous transaction.begin subscriber registers a placement control for one of the panes in a two-pane resize. The non-atomic proposal path already classified both panes as uncontrolled and writes the newly controlled pane directly without telling its owner. The desktop atomic branch checks for this exact transition before writing.
- evidence: read
- severity: low
- size: function
- cause: non-atomic resize commits use a stale placement-control decision
- confidence: sure

## The host's cell hit-test type hides grid displacement priority
- where: src/container-host/host.ts:267 (ContainerHost.cellAt)
- scenario: A headless binding calls cellAt for a compact grid with displacing drops, then serializes the hit into the placement patch. The runtime hit includes the priority that lets the source displace an incumbent, but a typechecked caller reading cell.priority gets a type error. A binding that copies only the advertised row and column loses displacement.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts, src/react/useContainerLayout.ts
- size: design
- cause: public result narrows LayoutCell to row and column
- confidence: sure

## A lock change above the target leaves a cached structural preview stale
- where: src/container-host/wire.ts:162 (wire)
- scenario: Preview a drop from the sole auto-pruning child group of an auto-unsplitting target. Initially the target would dissolve, so the host suppresses its preview. Set arrange on the target's parent while the pointer is stationary. The target can now survive the drop, but the host ignores the ancestor lock event and keeps its cached layout until another preview input changes.
- evidence: read
- severity: low
- size: function
- cause: preview invalidation excludes an ancestor whose arrange lock governs dissolution
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 13 findings, files read: 10 -->
