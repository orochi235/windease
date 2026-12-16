## Destroying the source host leaves a peer's incoming preview sized by a discarded measurement
- where: src/container-host/host.ts:324 (ContainerHost.destroy)
- scenario: A destination host lays out an incoming content-sized pane using the source host's natural measurement. Unmount the source layout binding while leaving both store nodes and the preview in place. Destroy clears the source measurement and unregisters the host, but the destination keeps its cached preview at the old size until another input changes. It should fall back as it does when the source reports null.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: teardown bypasses peer measurement invalidation
- confidence: sure

## Max-content measurement removes an inline width's important priority
- where: src/container-host/dom.ts:24 (maxContentWidth)
- scenario: Call observeNatural with width max-content on an inner element with inline width: 100% !important and a competing stylesheet width. After measurement the inline value returns as ordinary 100%, so a competing important rule can now win and permanently change the observed element's normal layout. The temporary read should restore the full declaration.
- evidence: read
- severity: medium
- size: line
- cause: width value saved without CSS declaration priority
- confidence: sure

## Stationary pointers go stale when a shadow-tree ancestor scrolls
- where: src/container-host/dom.ts:197 (observePointer)
- scenario: Mount a pointer-driven container inside a scrolling wrapper in a shadow root, move into the container, then scroll the wrapper with the pointer still over it. The wrapper's scroll event cannot reach document capture or the observed descendant, so the strategy keeps the old content coordinate. Pointer tracking should follow the scrolling ancestor inside the shadow tree.
- evidence: read
- severity: medium
- size: function
- cause: ancestor scroll listener lives outside the shadow root
- confidence: sure

## Dispatch can feed a click event to a live drag affordance with the same ID
- where: src/container-host/strategy-calls.ts:231 (dispatchAffordance)
- scenario: A custom strategy switches an affordance with stable ID between click and drag-x modes after a config change. While the old view is still displayed, click its button. Dispatch looks up the new drag affordance by ID alone and calls the strategy with that drag affordance and a click event. A stale event whose kind no longer matches should be ignored, as a stale reveal or bury already checks the kind.
- evidence: read
- severity: medium
- size: line
- cause: live lookup matches ID only
- confidence: sure

## Pending affordance proposals survive a strategy being switched away and back
- where: src/container-host/strategy-calls.ts:248 (dispatchAffordance)
- scenario: During a strip seam resize that writes two panes, a transaction.begin listener switches the host to grid and back to strip as part of a workspace restore. The fresh strip installation has the same registry object and ID, so the old gesture still writes its pre-restore sizes or state. The prepared operation should be discarded when its installation is replaced.
- evidence: read
- severity: medium
- size: function
- cause: stale operation guard compares strategy ID without installation identity
- confidence: sure

## A seam proposal can resize a replacement pane that reused the original ID
- where: src/container-host/placement.ts:158 (applyPlacements)
- scenario: During a two-pane strip resize, a synchronous placement-change listener on the first write replaces the second pane with a fresh pane having the same ID and parent. The next write applies the old pane's proposed size to the replacement. The proposal should follow the original node's lifetime.
- evidence: read
- severity: medium
- size: function
- cause: write validation checks membership by ID without lifecycle identity
- confidence: sure

## Reusing a preview object with a new cursor leaves the cached preview at the old point
- where: src/container-host/inputs.ts:87 (setPreview)
- scenario: A headless binding keeps one LayoutPreview object during a drag, calls setPreview and reads layout, then updates the object's cursor and calls setPreview again. The saved preview aliases the supplied object, so equality sees the new cursor on both sides and skips the invalidation. A pointer-sensitive drop preview should update with the second report.
- evidence: read
- severity: medium
- size: function
- cause: setter retains caller-owned mutable preview input
- confidence: sure

## A preview of an auto-unsplit group ignores new measurements from the surviving pane
- where: src/container-host/wire.ts:29 (wire)
- scenario: Drag one pane out of a two-pane auto-unsplit group onto its grandparent. In the grandparent's preview, the remaining pane supplies the group's projected size. Change the remaining pane's content so the group host reports a new natural size while the pointer stays still. The grandparent only invalidates for a measurement of the dragged ID, so the preview keeps the old geometry.
- evidence: read
- severity: medium
- size: function
- cause: peer measurement invalidation only tracks the inserted child
- confidence: sure

## A max-content measurement stays stale when descendant styling changes its intrinsic width
- where: src/container-host/dom.ts:158 (observeNatural)
- scenario: A content-sized pane measures a wrapping inner box with width max-content. Toggle a descendant's class to change horizontal padding while the inner box keeps the same constrained width and line count. Its ResizeObserver sees no box change and the mutation observer ignores attributes, so the stored unwrapped width remains stale. Descendant styling changes can require a fresh intrinsic measurement even with the same measured box.
- evidence: read
- severity: medium
- size: function
- cause: intrinsic-width observer omits descendant attribute changes
- confidence: sure

## An incoming preview draws a pane excluded by the destination's child filter
- where: src/container-host/compute.ts:77 (compute)
- scenario: A destination host uses includeChild to show only panes of a particular kind. Drag a different kind into it, with the drop allowed by the store. The preview lays out the incoming pane and displaces the incumbents. After the move commits, that same host excludes the pane and the incumbents snap back. The preview should represent the panes the host will draw.
- evidence: read
- severity: medium
- size: function
- cause: source filtering applies only to same-parent moves
- confidence: sure

## Blurring a child leaves a focus-filtered layout stale
- where: src/container-host/wire.ts:141 (wire)
- scenario: Use includeChild to draw only focused children. Read the layout with a focused pane, then call store.blurAll(). The lifecycle listener ignores the focus transition and the parent retains its lastFocusedId and container reference, so the cached layout still draws the blurred pane even after the store notification.
- evidence: read
- severity: medium
- size: line
- cause: filter invalidation ignores focus transitions
- confidence: sure

## Affordance dispatch computes empty-pane collapse from lagging publication
- where: src/container-host/strategy-calls.ts:216 (dispatchAffordance)
- scenario: With lifecycle publication dwell and a collapse policy, show the first child of a collapsed group, then dispatch a strip seam drag before that child publishes. The gesture is evaluated on truth for the surrounding items and config, but childToLayoutItem still decides the group's emptiness from the published tree. The reducer or placement proposal sees a collapsed extent after truth has already opened the group.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: live item projection calls published collapse resolver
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

<!-- done: 12 findings, files read: 10 -->
