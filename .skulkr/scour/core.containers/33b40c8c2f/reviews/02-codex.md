## A registered but unshown child prevents its container from collapsing
- where: src/collapse.ts:42 (isEmptyContainer)
- scenario: Register a child in a nested container and defer showNode until its content is ready. The child takes no part in layout, but its mounted lifecycle is treated as nonempty and the collapse policy is never asked.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: line
- cause: excludes hidden and destroyed instead of selecting visible
- confidence: sure

## A root constructor silently discards placement
- where: src/constructors.ts:49 (createNode)
- scenario: A host constructs a top-level pane with placement containing its size or position, using a typed CreateNodeInput. Without parentId the call accepts and discards the entire bag. The input type should require membership when supplying placement.
- evidence: read
- severity: low
- fix: src/constructors.ts
- size: design
- cause: parentId and placement declared independently
- confidence: sure

## Core container host reads and writes the DOM directly
- where: src/container-host.ts:327 (observe, observeNatural, observeScroll, observePointer)
- scenario: Importing the core host exposes methods implemented with ResizeObserver, DOM event listeners, scroll offsets and getBoundingClientRect in a core file. These operations belong in the DOM adapter under the repository boundary specified for this review.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts, src/container-host-dom.ts
- size: design
- cause: DOM adapter bodies live in the core class
- confidence: sure

## Destroying a container host leaves its pointer listeners attached
- where: src/container-host.ts:807 (destroy)
- scenario: Bind observePointer to a long-lived container element and destroy the host while the element stays mounted. All three pointer listeners keep the host alive and continue updating its pointer. A later attach can lay out with a pointer reported while the host was detached.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: pointer teardown is never retained by the host
- confidence: sure

## Reverting a controlled gesture can throw and leave the unwanted placement in the store
- where: src/container-host.ts:647 (#divertControlled)
- scenario: Pin a controlled strip pane and drag its resize seam. The strategy writes the size, then the host tries to restore it with a patch that also contains pinned, which patchPlacement rejects. A controlled desktop window with an explicit size and lock.resize hits the same failure when moved by its title band, because the revert includes size even though the strategy wrote only x and y. In both cases the edit remains in the store and the control never receives its proposal.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: rollback patch includes unchanged reserved and lock-guarded keys
- confidence: sure

## Split previews ignore updated split options at the same pointer position
- where: src/container-host.ts:481 (setPreview)
- scenario: A headless host calls setPreview again with the same cursor, source, target and edge but new split.config gap or padding. The cached preview keeps the old halves even though the new configuration describes different geometry.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts
- size: function
- cause: equality check omits split config
- confidence: sure

## A menu close can target a node that has already been removed
- where: src/close.ts:15 (requestClose)
- scenario: With a throttled store, remove a visible node and run the close shortcut before the removal publishes. The published record is still visible, so the helper emits a request for the removed id. A listener that follows the README and calls hideNode on confirmation gets an unknown-node error.
- evidence: read
- severity: medium
- fix: src/close.ts
- size: line
- cause: action validation uses the lagged record
- confidence: sure

## Rendering a container can leak a host before React commits it
- where: src/container-host.ts:192 (constructor)
- scenario: Mount the React hook in StrictMode. Its useMemo initializer constructs a host during render, and React can discard one of the initialized instances before the effect runs. The discarded instance already has store and event subscriptions and never has an effect cleanup to destroy it.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: design
- cause: store subscriptions are acquired during render
- confidence: sure

## Layout and gestures initialize strategy state from different child data
- where: src/container-host.ts:917 (#compute)
- scenario: Use a desktop strategy wrapping an icon layout whose initialState seeds state from its items. The first layout seeds from id-only items, so desktop cannot identify children marked icon or minimized in placement. Dispatch and command seed from full items and can start from a different arrangement.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: layout strips child data before initializing state
- confidence: sure

## Dispatch cannot find an affordance that depends on the current pointer
- where: src/container-host.ts:699 (dispatchAffordance)
- scenario: A custom strategy uses the supplied pointer to draw a handle over the hovered pane and handles it in dispatchAffordance. The host displays that handle, then reconstructs the layout without pointer and silently skips its handler.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: dispatch drops the pointer layout input
- confidence: sure

## Pointer-driven layout uses screen distances under a scaled view
- where: src/container-host.ts:553 (observePointer)
- scenario: Display a pointer-driven layout at a fit scale of 2 and move 100 screen pixels from its left edge. A strategy drawing a child at the reported pointer gets x=100 layout pixels and draws it 200 screen pixels from the edge. The layout input should be x=50.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: client coordinates are translated without converting scale
- confidence: sure

## A strategy switch can return the old cached layout in the same tick
- where: src/container-host.ts:214 (#wire)
- scenario: Read a measured strip host, call setStrategy to switch to grid while no state has been persisted, then read layout immediately. Only container.strategyChanged fires synchronously, which the host does not subscribe to, so it returns the old strip layout until the store subscription runs.
- evidence: read
- severity: low
- fix: src/container-host.ts
- size: line
- cause: synchronous invalidation omits strategy changes
- confidence: sure

## Removing a scroll binding leaves the old offset in layout
- where: src/container-host.ts:432 (observeScroll)
- scenario: Give a React Container a scrollRef, scroll down, then remove the scrollRef while keeping the Container mounted. Cleanup removes the listener but the last offset remains in every layout, so sticky and focus geometry still use the previous scroller's position.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: observer teardown retains reported offset
- confidence: sure

## Controlled placement emits transient edits to synchronous observers
- where: src/container-host.ts:732 (dispatchAffordance)
- scenario: Register a placement control and a store node.placementChanged listener, then drag the controlled pane. The listener sees a real store write and its reversal even when the host declines the proposal. The transactions only bracket these events, so listeners can read or persist the intermediate size despite the controlled-placement contract.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/layout-types.ts, src/layout/strip.ts
- size: design
- cause: controlled writes are applied and reverted instead of diverted before mutation
- confidence: sure

## A failed split preview can make the dragged child disappear
- where: src/container-host.ts:970 (#compute)
- scenario: In a headless registry with strip but no registered split strategy, preview splitting a pane onto its sibling. The layout adapter removes the same-parent source before layout. When the host cannot apply the prospective split, it returns that result as a regular layout with the source missing, rather than restoring the unsplit arrangement.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/layout-node-adapter.ts
- size: function
- cause: preview removes source before knowing the split can be applied
- confidence: sure

## Old natural-size teardown can clear a replacement measurement
- where: src/container-host.ts:379 (observeNatural)
- scenario: A DOM host starts observing a replacement element for the same content-sized child before releasing the old element. After the replacement reports its size, the old cleanup deletes the size by child id. The pane returns to its fallback extent even though the replacement is still observed, and ResizeObserver need not emit again until the replacement changes size.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: teardown clears the shared measurement without checking ownership
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/container-host.ts

<!-- done: 16 findings, files read: 6 -->
