## A registered but unshown child keeps a container from collapsing

- where: src/collapse.ts:47 (isEmptyContainer)
- scenario: Register a child inside a collapsible pane and defer showNode until its content is ready. Its lifecycle is mounted and layout excludes it, but the pane is counted as occupied and stays expanded.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: occupancy check accepts mounted children
- confidence: sure

## Close requests can describe a node that has already moved or disappeared

- where: src/close.ts:15 (requestClose)
- scenario: With publication throttled, move a visible panel and request close before publication catches up. The event reports the previous parent. An unpublished hide can likewise allow a close request for a node that is already hidden.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mutation-side request checks the published node
- confidence: sure

## ContainerHost performs DOM observation and event handling inside core

- where: src/container-host.ts:327 (observe, observeNatural, observeScroll, observePointer)
- scenario: A DOM binding calls observeScroll or observePointer. Core reads scroll offsets or element bounds and binds DOM events directly. The viewport and natural-size methods likewise instantiate DOM observers in core. These browser operations belong in the DOM adapter under the review's core boundary.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: design
- cause: DOM binding methods implemented in core
- confidence: sure

## Destroying a host leaves its pointer listeners attached

- where: src/container-host.ts:553 (observePointer)
- scenario: A standalone host starts observing a pointer-sensitive element, then calls destroy while the element remains mounted. The three listeners retain the host and continue to set its pointer. Reattaching lets the old element drive layout again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer observation teardown is never registered with the host
- confidence: sure

## Destroying a host retains its controlled placement callbacks

- where: src/container-host.ts:807 (destroy)
- scenario: Register a placement control, destroy the host, then attach the host again for a new renderer. A gesture is still diverted to the previous renderer's callback unless it separately removed its registration.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: placement controls survive host teardown
- confidence: sure

## A pinned controlled pane throws after its gutter resize has already committed

- where: src/container-host.ts:653 (#divertControlled)
- scenario: Give a controlled strip pane a pin through setPinned or the Panel pinned prop, then drag its gutter. Dispatch writes its new size. The revert includes the unchanged reserved pinned key, so patchPlacement throws and the controlled pane keeps the size the gesture wrote.
- evidence: read
- severity: high
- fix:
- size: function
- cause: revert patch includes unchanged reserved placement keys
- confidence: sure

## Throttling defeats controlled placement diversion

- where: src/container-host.ts:649 (#divertControlled)
- scenario: Flush a throttled store containing a controlled strip pane, then dispatch a gutter drag. The strategy updates truth, but the before and after reads both see the old published placement. No callback fires, the write survives, and a later flush publishes it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: diversion compares published snapshots during a synchronous write
- confidence: sure

## A throwing placement controller leaves later controlled panes resized

- where: src/container-host.ts:655 (#divertControlled)
- scenario: Two controlled panes share a neighbor-mode seam. The first controller throws while committing to host state. Both panes have already been written and only the first has been reverted when the exception unwinds the transaction. The second callback never runs and its size remains changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: user callbacks run before all controlled writes are restored
- confidence: sure

## Controlled gutter drags emit the placement writes they promise to leave to the host

- where: src/container-host.ts:735 (dispatchAffordance)
- scenario: Listen to node.placementChanged while dragging a controlled pane's gutter. The listener receives a size write and its reversal synchronously and can read the temporary geometry during the first event. The transaction brackets both events without suppressing either, so persistence or other listeners can act on a resize the placement controller declines.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/strip.ts, src/layout/desktop.ts
- size: design
- cause: controlled dispatch writes and compensates instead of diverting before mutation
- confidence: sure

## A headless measurement is retained after its child leaves

- where: src/container-host.ts:356 (#writeNatural)
- scenario: A headless host measures content-sized children with setNaturalSize and removes them through the store as they leave. The host keeps one measurement per departed ID until destroy or an explicit null report. A replacement using an old ID starts with its predecessor's size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement cache is disconnected from membership and removal
- confidence: sure

## Render-phase construction leaks discarded React hosts

- where: src/container-host.ts:196 (constructor)
- scenario: Mount useContainerLayout in React StrictMode. Its useMemo constructor can run twice while only the retained host gets an effect cleanup. The discarded constructor already subscribed to the store and its event bus, which retain it and can keep running collapse checks.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: design
- cause: constructor installs subscriptions before React commits
- confidence: sure

## Pointer-sensitive layouts use screen distance inside a zoomed container

- where: src/container-host.ts:553 (observePointer)
- scenario: Observe the pointer in a nested container drawn under a scale of 2. A pointer 50 layout pixels from its edge is reported at 100, so pointer-sensitive strategies react at the wrong position.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: line
- cause: pointer offset never divided by the composed scale
- confidence: sure

## Affordance dispatch reconstructs the layout without its pointer input

- where: src/container-host.ts:702 (dispatchAffordance)
- scenario: A custom layout strategy emits a resize handle only while the cursor is over its pane, using the declared pointer input. The rendered handle sends a drag, but the fresh layout in dispatch receives no pointer, so the host cannot find the handle and skips the strategy's placement dispatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rendering and dispatch use separate layout inputs
- confidence: sure

## Invalid affordance IDs still reach a strategy's reducer

- where: src/container-host.ts:738 (dispatchAffordance)
- scenario: In a page container, dispatch a click for a page button whose page just disappeared. The lookup finds no affordance, but the page reducer accepts its numeric suffix and persists it. A page that later returns can unexpectedly become active from the stale state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordance presence gates placement dispatch only
- confidence: sure

## Initial state sees different item data when rendering and dispatching

- where: src/container-host.ts:918 (#compute)
- scenario: A custom strategy seeds a size from the first item's preferredSize or placement. Before it has persisted state, rendering calls initialState with IDs only, while command and affordance dispatch seed it from complete items. The displayed layout and its first command start from different state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render path strips fields from initialState items
- confidence: sure

## Updating a split preview's configuration can leave its old geometry cached

- where: src/container-host.ts:481 (setPreview)
- scenario: A headless renderer updates the configured split gap while holding the same target, edge, and cursor. setPreview treats the new input as equal and keeps the old split. The React hook also omits the configuration from its effect key.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: split config omitted from preview equality
- confidence: sure

## Switching strategy can skip validation of its inherited config

- where: src/container-host.ts:842 (#checkConfig)
- scenario: Lay out a grid configured with cols, switch to a strip with setStrategy, then read the layout. setStrategy preserves config identity and the host skips validating cols against the strip, suppressing the trace for the unrecognized key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: validation cache keys on config without strategy
- confidence: sure

## A failed split preview can remove its source from the displayed layout

- where: src/container-host.ts:961 (#compute)
- scenario: A standalone host with a registry lacking strip previews a same-parent split. The layout adapter first removes the source from the items. The host then cannot generate the halves and returns the modified layout with isPreview false. The source disappears even though the documented fallback is the unsplit layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed split keeps results computed with preview items
- confidence: sure

## Collapse policy recursion protection suppresses queries against independent stores

- where: src/collapse.ts:55 (resolveCollapse)
- scenario: A host coordinating two stores asks the second store's policy whether its own pane should stay open. The nested call is for an independent pane with an independent policy, but it returns null without invoking that policy because the first store is consulting one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursion guard is global across all policy queries
- confidence: sure

## Root constructor silently discards placement accepted by its input type

- where: src/constructors.ts:31 (CreateNodeInput)
- scenario: createNode({ id, container, placement: { size: { w: 250 } } }) typechecks, but no parent means no membership and the supplied placement vanishes. The root variant can exclude placement at compile time.
- evidence: read
- severity: low
- fix:
- size: design
- cause: placement is optional independently of parentId
- confidence: sure

## Constructor accepts pins that already contradict the parent's child order

- where: src/constructors.ts:58 (createNode)
- scenario: Register a second child with placement: { pinned: 0 }. Registration appends it at index 1, yet getPinnedIndex reports 0. The reserved pin can also be injected this way under a parent that disables pinning.
- evidence: read
- severity: medium
- fix: src/store.ts, src/snapshot.ts
- size: design
- cause: raw initial placement bypasses the pin invariant
- confidence: sure

## Batch moves let arriving page numbers change where the batch lands

- where: src/container-host.ts:784 (#land)
- scenario: An assigned-page destination has only pages 0 and 1 left after removing its page-5 child, with its stored selection still 5 and its visible page clamped to 1. Move two visible children carrying page 5 into it together. The first land call excludes only its own child, so the second arrival makes page 5 appear to exist and both children land on 5. They should land on the page shown before the batch arrived.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: design
- cause: settlement forwards singleton arrivals after the entire batch is inserted
- confidence: sure

## The first layout can report zero scroll after the host has set an offset

- where: src/container-host.ts:910 (#compute)
- scenario: Bind an already-scrolled element before the first viewport measurement, then read layout. The no-viewport branch returns the default zero scroll despite setScroll having recorded the element's offset. A subsequent setScroll with the same value short-circuits and cannot correct the snapshot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty layout branches drop presentation inputs
- confidence: sure

## An immediate layout read after a strategy swap can still return the old strategy's layout

- where: src/container-host.ts:252 (#wire)
- scenario: Read a stateless grid layout, switch its container to strip with setStrategy, and read layout again in the same task. With no previous state to clear, the only synchronous event is container.strategyChanged, which the host ignores. It returns the cached grid layout until the store notification.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing synchronous strategy-change invalidation
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/container-host.ts

<!-- done: 24 findings, files read: 6 -->
