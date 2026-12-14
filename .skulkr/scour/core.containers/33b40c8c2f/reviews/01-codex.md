## A registered child that has never been shown prevents its container from collapsing

- where: src/collapse.ts:48 (isEmptyContainer)
- scenario: Register a panel inside an otherwise empty side container and defer showNode until the panel is ready. Layout excludes the mounted panel, but the empty side container keeps its expanded extent instead of applying the collapse policy.
- evidence: read
- severity: medium
- fix: src/collapse.test.ts
- size: line
- cause: mounted lifecycle counted as visible
- confidence: sure

## A close request can be emitted twice for a pane hidden by the first request

- where: src/close.ts:15 (requestClose)
- scenario: With a lifecycle dwell, handle node.closeRequested by calling hideNode, as documented. A second requestClose before the hide publishes still sees a visible pane and emits again. A listener that calls hideNode again hits an illegal hidden-to-hidden transition.
- evidence: read
- severity: medium
- fix: src/close.ts
- size: line
- cause: action eligibility is checked against published lifecycle
- confidence: sure

## createNode silently accepts and discards placement on a root

- where: src/constructors.ts:32 (CreateNodeInput)
- scenario: Create a node with a placement bag while omitting parentId, for example when a shared node builder makes its parent optional. The call typechecks and drops the entire bag. Roots cannot hold placement, so the input type should require parentId when placement is supplied.
- evidence: read
- severity: low
- fix: src/constructors.ts
- size: design
- cause: placement and parentId are independently optional
- confidence: sure

## A resize of a pinned controlled pane throws after writing the proposed size

- where: src/container-host.ts:654 (#divertControlled)
- scenario: Pin a strip pane registered with onPlacementChange, then drag its resize seam. The strategy writes the size and the host's undo patch includes the unchanged pinned key. Store.patchPlacement throws on that reserved key, so the proposal remains in the store and the controlled callback never runs.
- evidence: read
- severity: high
- fix: src/container-host.placement-control.test.ts
- size: function
- cause: restoration replays unchanged reserved keys inside a non-rollback transaction
- confidence: sure

## Throttling lets controlled resize writes escape without a callback

- where: src/container-host.ts:649 (#divertControlled)
- scenario: Configure store notifyMs and drag a controlled strip pane. The strategy writes the new size synchronously to truth, but the comparison uses getNode before publication and sees the same old placement as the snapshot. The host skips diversion and the uncontrolled write publishes later.
- evidence: read
- severity: medium
- fix: src/container-host.placement-control.test.ts
- size: line
- cause: controlled write capture and comparison use published placement
- confidence: sure

## The controlled placement callback can run before sibling proposals have been restored

- where: src/container-host.ts:656 (#divertControlled)
- scenario: Resize a neighbor seam between two controlled panes. The first pane's callback can serialize the store and see the second pane's uncommitted size. If that callback throws, the second pane's proposal stays in the store because the transaction does not roll back.
- evidence: read
- severity: medium
- fix: src/container-host.placement-control.test.ts
- size: function
- cause: callbacks interleaved with restoration
- confidence: sure

## React can leave a discarded host subscribed to the store

- where: src/container-host.ts:196 (constructor)
- scenario: Mount a bound container under React StrictMode. useContainerLayout creates the host in useMemo, whose calculation can run twice. Both hosts subscribe during construction, but the effect cleanup only receives the retained instance. The discarded host remains subscribed and can run a second land hook for arrivals.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/react/Container.strictmode.test.tsx
- size: design
- cause: render-time construction creates external subscriptions
- confidence: sure

## Host destruction leaves pointer listeners installed

- where: src/container-host.ts:561 (observePointer)
- scenario: Bind a pointer-sensitive host to an element, destroy the host, and keep the element mounted. The element keeps all three handlers and retains the host. If the host is attached again, pointer events on the old element continue to drive layout.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: pointer teardown is owned only by the returned closure
- confidence: sure

## Pointer-sensitive layouts use screen pixels at non-identity zoom

- where: src/container-host.ts:557 (observePointer)
- scenario: Put a pointer-sensitive container inside a parent scaled to 0.5 by a view. A pointer 50 screen pixels from the measured left edge is 100 layout pixels into the container, but the strategy receives x=50 and responds at the wrong position.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: line
- cause: viewport-relative point computed without inverting composed scale
- confidence: sure

## The core host reads DOM geometry and owns browser observers and listeners

- where: src/container-host.ts:327 (observe)
- scenario: Use the documented viewport, natural-size, scroll, or pointer observation helpers. The core module instantiates ResizeObserver, reads element scroll and bounding geometry, and registers browser listeners directly. The boundary for this audit puts those reads and writes in DOM adapters.
- evidence: read
- severity: medium
- fix: src/container-host-dom.ts, src/react/useContainerLayout.ts, src/index.ts
- size: design
- cause: browser bindings implemented inside the core host
- confidence: sure

## Layout initializes strategy state with less item data than dispatch does

- where: src/container-host.ts:920 (#compute)
- scenario: Wrap a stateful tiled strategy with floatingStrategy and mark a pane floating. The first layout seeds the wrapper with id-only items, causing the inner initializer to receive the floating pane as tiled. A command or gesture seeds from fully projected items and excludes that pane. An inner strategy seeding pane ratios or an id-indexed tree therefore sees two different initial arrangements for the same container.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: layout strips item fields before calling initialState
- confidence: sure

## A non-rendered floating handle still accepts reducer events

- where: src/container-host.ts:709 (dispatchAffordance)
- scenario: Start dragging a floating panel, then clear its preferred size while the pane has no natural size. The strategy withholds the now-unsized panel and emits no handle. A queued drag event still reaches floatingStrategy.reduce for the visible child and changes its stored coordinates, which becomes apparent when the size is restored.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: a missing affordance skips lock validation but does not stop reduce
- confidence: sure

## The dispatch layout omits the pointer that generated its visible affordances

- where: src/container-host.ts:699 (dispatchAffordance)
- scenario: Register a strategy that shows a drag handle when its optional pointer input is over a pane and handles it via dispatchAffordance. The handle appears in host.layout, but dispatch recomputes the strategy without the pointer, cannot find the advertised handle, and skips the strategy's dispatch hook.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: separate layout input assembly for rendering and dispatch
- confidence: sure

## Removing and recreating an imperatively measured child reuses its old size

- where: src/container-host.ts:365 (#writeNatural)
- scenario: A headless host reports setNaturalSize for a content-sized child, unregisters that child, and later registers a different child using the same id. Layout uses the old child's size before the new child is measured. If the host instead uses a fresh id for every child, the same missing eviction retains each removed child's measurement until host destruction.
- evidence: read
- severity: medium
- fix: src/container-host.natural.test.ts
- size: function
- cause: measurement cache only evicts on explicit clearing or host destruction
- confidence: sure

## An old natural-size teardown can clear a replacement observation

- where: src/container-host.ts:396 (observeNatural)
- scenario: Rebind a pane's measurement to a replacement element, let that element report its size, then dispose the old binding. The old teardown deletes the measurement keyed by pane id even though the new observation owns it. Layout falls back until the new element resizes again.
- evidence: read
- severity: medium
- fix: src/container-host.natural.test.ts
- size: function
- cause: natural observation teardown has no ownership check
- confidence: sure

## A synchronous arrival can run the strategy that the destination just replaced

- where: src/container-host.ts:776 (#land)
- scenario: In a throttled store, switch a destination from strip to an assigned page strategy and move a child into it before the next publish. The transit event runs immediately, but the landing hook looks up the published strip and skips the page assignment. The incoming child retains its old parent's page and can be missing from the page on screen.
- evidence: read
- severity: medium
- fix: src/container-host.pages.test.ts
- size: line
- cause: synchronous move bookkeeping chooses the strategy from published state
- confidence: sure

## A guarded collapse lookup suppresses policy answers for unrelated containers

- where: src/collapse.ts:68 (resolveCollapse)
- scenario: Configure two empty side containers so the second collapses only if the first keeps its width. The policy can ask resolveCollapse for the first container while answering for the second. The global boolean forces that lookup to return null even if the first's independent policy answer is a collapsed extent, so both collapse.
- evidence: read
- severity: low
- fix: src/collapse.test.ts
- size: function
- cause: recursion guard is global instead of tracking the active store and node
- confidence: sure

## Scroll disappears from a layout snapshot when no strategy is registered

- where: src/container-host.ts:912 (#compute)
- scenario: Set the viewport and report scroll before the first layout read while the container's strategy is unavailable. The returned layout reports zero scroll. Reporting the same offset again is deduplicated, so the snapshot continues to report zero even though the host has the real offset.
- evidence: read
- severity: low
- fix: src/container-host.scroll.test.ts
- size: line
- cause: empty-layout branches reuse the constant scroll instead of host state
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/container-host.ts

<!-- done: 18 findings, files read: 6 -->
