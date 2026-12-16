## Reordering a pinned pane announces the new index with its old grid cell
- where: src/store/move/reorder.ts:88 (applyReorder)
- scenario: Pin a grid pane at index 0 with placement.cell set, then reorder it to index 1. A synchronous node.pinnedChanged listener laying out the grid sees index 1 alongside the old cell, so the pane still occupies the old cell. The same happens with an explicit arrival cell: the listener sees the old cell. Install the resolved order, pin and cell together before announcing any part of the change.
- evidence: read
- severity: medium
- fix: src/store/pins.ts, src/store/patches.ts
- size: function
- cause: pin notifications precede placement writes
- confidence: sure

## A release listener can lock a destination and the move still lands there
- where: src/store/move/transit.ts:23 (releaseForMove)
- scenario: When node.transitioned reports releasing, a host listener calls store.setLock(destination, { accept: true }). Both moveNode and moveNodes precheck locks before the release and pass a callback that only checks the destination's capability and lifecycle. The pane still lands in the locked destination. Revalidate permissions and any arrival patch after the release callbacks, before changing parent links.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: post-release validation omits lock checks
- confidence: sure

## A same-index grid placement from a pending observer is overwritten by the older reorder
- where: src/store/move/reorder.ts:97 (applyReorder)
- scenario: In a throttled grid, reorder an unpinned pane from index 0 to 1 with arrivalPlacement.cell set to A. In the parent's throttle.pending listener, call reorderInParent for that pane at index 1 with arrivalPlacement.cell set to B. The inner call applies B through the same-index fast path, so the order reference stays the same. The outer call then applies A over B. The newer placement should survive, just as it does when the observer also changes the index.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: order identity guards a placement write
- confidence: sure

## A no-op pinned reorder can suppress the enclosing reorder's cell clear and event
- where: src/store/move/reorder.ts:75 (applyReorder)
- scenario: Reorder a pinned grid pane from index 0 to 1 while it has a cell. In node.pinnedChanged, call reorderInParent for the pane at its newly reported index 1 with no options. Because it is pinned, the inner call stages an identical order with a fresh array and emits no reorder event. The outer call sees the new array as superseding its work, so the old cell remains and neither call emits node.reordered for the real move.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: identical pinned order replaces the live order reference
- confidence: sure

## The container view exposes a different tree from the published child and parent selectors
- where: src/store/reads.ts:45 (getContainerView)
- scenario: On a store with notifyMs throttling, flush a pane under A and then move it to B. Before publication, getParent(pane) and getChildren(A) still describe the pane under A, but getContainerView(A).childOrder has removed it and getContainerView(B).childOrder has added it. A consumer combining the public selectors gets conflicting topology for the same observation. Provide a published container view alongside an explicitly named truth read for mutation planning.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/split.ts, src/react/presets/shell/PresetShell.tsx, src/react/dnd/useStack.ts
- size: design
- cause: container view reads truth directly
- confidence: sure

## Stack fallback can select a tab the host excludes from layout
- where: src/store/move/settle.ts:217 (fallback)
- scenario: Attach a ContainerHost whose includeChild excludes C from a stack ordered [A, B, C, D], with activeId B and fallback 'next'. Hide or remove B. Fallback promotes C because its lifecycle is visible, but the host filters C out before layout, so the stack shows A. D is the next tab the user can see and should become active.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/move/move-nodes.ts
- size: function
- cause: fallback eligibility ignores the host's child filter
- confidence: sure

## Deferred auto-unsplit can promote a newly mounted pane after removal left no survivor
- where: src/store/move/settle.ts:99 (coalesceParent)
- scenario: A mounted Zone has rehome and autoUnsplit enabled, and its sole child was moved there from another JSX parent. Unmount that child while mounting a new child under the Zone in the same commit. Binding cleanup defers coalescence to a microtask and the removal leaves the Zone empty. The microtask sees the newly mounted child as the sole child and dissolves the Zone, even though the removal never left one survivor. Bind the deferred check to the removal and its candidate survivor.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/react/useNodeBinding.ts
- size: function
- cause: deferred coalescence checks the latest count without the removal's survivor
- confidence: likely

## Files read

src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts

<!-- done: 7 findings, files read: 7 -->
