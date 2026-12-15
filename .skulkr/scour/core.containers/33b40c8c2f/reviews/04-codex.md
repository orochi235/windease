## An empty pane collapses before its last child disappears from published layout
- where: src/collapse.ts:48 (isEmptyContainer)
- scenario: In a strip using collapse(), enable a lifecycle publication dwell and hide the sole visible child of a nested container. The child's published lifecycle still says visible and the nested layout still includes it, but the parent immediately gives the nested container zero width. The pane should keep its space until the child leaves the published layout.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/container-host.ts
- size: design
- cause: collapse eligibility reads truth while layout reads published children
- confidence: sure

## Empty panes can stay shut after drop acceptance changes mid-drag
- where: src/container-host.ts:562 (setDrag)
- scenario: Give an empty strip pane collapse({ dragTo: 200 }) and a drop target whose acceptPolicy reads the app's current permission. Start dragging while permission is denied, then enable it without changing the store. The next hover sample uses the new policy but passes the same CollapseDrag object to the host, which keeps the pane at zero width. The pane should open once the drag becomes acceptable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag identity used as a cache key for a live acceptance callback
- confidence: sure

## A later reserved placement key can leave an affordance half applied
- where: src/container-host.ts:692 (#applyPlacements)
- scenario: A custom divider returns two placement proposals, first a new size for one pane and then a new size plus a held pinned index for the other. The proposal type accepts both patches. The first pane resizes and the second patch throws pinned-reserved, leaving the first resize committed. The host should reject the proposal batch before writing either pane.
- evidence: read
- severity: medium
- fix: src/layout-types.ts
- size: function
- cause: store patch validation runs inside the non-rollback write loop
- confidence: sure

## Preview updates discard changes to the incoming pane's layout data
- where: src/container-host.ts:535 (setPreview)
- scenario: A headless grid host previews a card from another container, then supplies a replacement preview whose insertItem span changes from one column to two while the cursor, cell, and insertion index stay fixed. The host keeps the old preview and shows a one-column card. The next layout should use the new span.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview equality omits insertItem
- confidence: sure

## The grid fast-preview path drops the explicit reorder flag
- where: src/container-host.ts:987 (#compute)
- scenario: A host building a preview from a filtered view supplies reorder: true with insertItem for a grid child absent from the current visible items, such as a hidden pane being reordered by a separate outline. The grid is already at maxItems. Its fast preview infers an insertion and rejects it, although the grid hook explicitly accepts a reorder even above capacity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete forwarding of preview inputs
- confidence: sure

## A round-trip move can permanently drop a mounted pane's content measurement
- where: src/container-host.ts:317 (#wire)
- scenario: In one synchronous transaction, move a content-sized child to a second container and back to its original slot. React can reconcile just the final tree and retain the original measurement element, but the original host already unobserved it and erased its natural size on the first move. The pane falls back to its unmeasured size and later content resizes go unnoticed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous move cleanup revokes an observation owned by a still-mounted binding
- confidence: sure

## ContainerHost reads and binds DOM elements in the core module
- where: src/container-host.ts:481 (observeScroll)
- scenario: A browser binding calls observeScroll to track an overflow pane. Core code directly reads scrollLeft and scrollTop and installs the DOM listener. The same core file binds pointer events and manages ResizeObserver instances. The headless setters already accept the corresponding inputs and the DOM work belongs in an adapter.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts, src/container-host-dom.ts
- size: design
- cause: DOM adapter implementations live in the core host
- confidence: sure

## A command can write the previous strategy's state into its replacement
- where: src/container-host.ts:807 (command)
- scenario: With throttle.notifyMs configured, switch a container from pageStrategy to floatingStrategy, then invoke host.command({ type: 'next' }) before the publication flush. The host selects the still-published page strategy, initializes its state after setStrategy cleared it, and saves page state into the floating container. The command should use the strategy being mutated.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: command selects a published strategy and writes to truth
- confidence: sure

## Null strategy state is replaced with initial state on every read
- where: src/container-host.ts:855 (#currentState)
- scenario: A custom strategy uses null to represent a cleared selection and initialState to select the first pane. A clear command saves null successfully, but the next layout reselects the first pane. Null is a JSON-safe persisted state and should reach the strategy unchanged.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback treats stored null as absent
- confidence: sure

## A pinned panel's controlled resize proposes a placement prop that throws
- where: src/container-host.ts:700 (#applyPlacements)
- scenario: Render a Panel with pinned={0} and use onPlacementChange to save the proposed placement and pass it back as the placement prop. Drag its resize seam. The full placement copy contains the store-managed pinned key, so the next Panel render rejects it. Committing a controlled resize should preserve the pin through its dedicated prop and accept the proposed placement.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: function
- cause: controlled proposal includes a reserved store-owned field
- confidence: sure

## Successful split previews can be reported as ordinary layouts
- where: src/container-host.ts:1027 (#compute)
- scenario: Use a custom parent strategy that places its supplied items and ignores the optional preview input. With strip registered, preview a cross-parent split onto a placed child. The host installs both half-rects but returns isPreview false because the parent did not set that flag. React omits the incoming pane's placeholder because it uses that flag to decide whether to render it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview status comes from the parent strategy after the host applies the split itself
- confidence: sure

## Destroying a detached host leaves its observers and listeners active
- where: src/container-host.ts:861 (destroy)
- scenario: Construct a detached host, bind observeScroll to an overflow element, then discard the host before it attaches and call destroy. The scroll listener still closes over the discarded host and receives future scroll events. The same cleanup gap applies to its pointer and resize bindings.
- evidence: read
- severity: low
- fix:
- size: function
- cause: detached subscription state also gates cleanup of independently installed bindings
- confidence: sure

## Files read
src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/container-host.ts

<!-- done: 12 findings, files read: 6 -->
