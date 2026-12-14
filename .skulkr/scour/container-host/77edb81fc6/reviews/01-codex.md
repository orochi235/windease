## Updating an incoming preview item leaves the old geometry cached
- where: src/container-host/inputs.ts:60 (setPreview)
- scenario: A headless host calls setPreview with an incoming card, then supplies the same ID, slot and cursor with an updated insertItem containing the card's measured size. The equality check discards the second input, so a strategy using natural sizes keeps drawing the old preview until some other preview field changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview equality omits insertItem
- confidence: sure

## The fast preview drops the caller's reorder flag
- where: src/container-host/compute.ts:139 (compute)
- scenario: A headless binding previews reordering an existing but currently hidden grid child by passing reorder: true with its insertItem. The visible item list excludes that source, so the fast hook infers an external insertion and rejects the preview when the visible children already fill the configured capacity. The grid hook accepts that same request when given the flag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: incomplete fast-preview argument forwarding
- confidence: sure

## A successful split preview can be published as an ordinary layout
- where: src/container-host/compute.ts:179 (compute)
- scenario: A registered parent strategy places the onto-child but leaves isPreview unset, as the strategy contract permits. The host successfully splits the slot and inserts the source rect, then publishes isPreview: false. React consequently omits the preview markers and source treatment even though the geometry is projected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: split success is reported using the parent strategy flag
- confidence: sure

## A reserved pin proposal can leave the preceding pane resized
- where: src/container-host/placement.ts:108 (applyPlacements)
- scenario: A custom seam strategy returns a size patch for the first pane and a pinned patch for the second pane, using the public PlacementProposal type. The first pane is resized, then patchPlacement throws for the reserved pinned key. The transaction keeps the first resize. All patches need validation before any pane is changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transaction starts before reserved-key validation
- confidence: sure

## An external preview stays stale when its source hints change
- where: src/container-host/wire.ts:74 (wire)
- scenario: A host previews a card from another container without supplying insertItem, and the card's preferred size changes while the pointer stays still. The host derived that size from the source node, but the hints event only invalidates the source container's layout. The target keeps the old rect until an unrelated invalidation or pointer movement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event dependencies omit the preview source
- confidence: sure

## An arrival hook cannot classify the arriving child from its own inputs
- where: src/container-host/strategy-calls.ts:99 (land)
- scenario: Move an icon into desktopStrategy(pageStrategy(gridStrategy)) while its icon page is showing page 1. The host removes the current arrival from items before calling land. Desktop finds icon IDs in items, drops the arriving ID from the hook call, and the page strategy never assigns the icon to page 1. The icon retains its old container's page.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/layout/page.ts
- size: design
- cause: arrivals are filtered before wrapper strategies can route them
- confidence: sure

## Detached hosts silently retain stale snapshots after input changes
- where: src/container-host/state.ts:88 (invalidate)
- scenario: Construct a detached host and read layout to get the initial snapshot, then call setViewport and read again before attach. The cached viewport stays null, because invalidate exits before marking the cache dirty. Detachment should suppress subscriptions and notifications while still letting direct input changes reach layout reads.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts
- size: function
- cause: detachment suppresses cache invalidation
- confidence: sure

## Destroy can leave a detached host's DOM listeners installed
- where: src/container-host/host.ts:267 (ContainerHost.destroy)
- scenario: Prepare a detached host, bind a scroll box or natural-size observer, then abandon it and call destroy without ever attaching. The binding methods install listeners or observers immediately, but destroy returns before removing them. The same leak occurs if a binding is installed after destroy and the caller destroys the host again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detached and torn-down hosts share one lifecycle flag
- confidence: sure

## Placement writes bypass validation when the child is controlled
- where: src/container-host/placement.ts:58 (writePlacement)
- scenario: An application registers a placement control and sends a size patch through writePlacement after lock.resize is enabled. The owner gets a change it can commit declaratively even though the same write throws on an uncontrolled child. A patch with pinned likewise reaches the controlled owner while Store.patchPlacement rejects it.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: validation lives only on the uncontrolled branch
- confidence: sure

## A rejected resize proposal still commits the affordance's state
- where: src/container-host/strategy-calls.ts:64 (dispatchAffordance)
- scenario: A custom affordance computes its affected pane from the current selection and proposes a size for a resize-locked child. applyPlacements rejects the batch, but dispatch still invokes reduce and persists its new state, so an affordance that tracks its seam position in state advances while the pane does not.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: proposal refusal is indistinguishable from successful application
- confidence: sure

## A flow container still answers strategy cells and accepts strategy gestures
- where: src/container-host/strategy-calls.ts:13 (cellAt)
- scenario: Switch a measured grid to hints.render: 'flow' while leaving its registered strategy and drop.cell configuration in place. Its children now follow CSS, yet the host still offers cells from the grid's hypothetical layout, so a drop can commit a cell unrelated to the displayed children. dispatchAffordance can likewise run the old layout and accept an affordance ID the flow layout cannot display.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: imperative strategy entry points bypass the flow guard
- confidence: sure

## A pending strategy swap can write state from the outgoing strategy
- where: src/container-host/strategy-calls.ts:73 (command)
- scenario: In a throttled store, publish a paged container, switch its strategy to strip, and invoke the page-next shortcut before the new container record publishes. command picks the outgoing page strategy from getNode, then writes its returned page state to the current strip container. The swap's state reset should survive the shortcut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: command selects from the published record and writes to truth
- confidence: sure

## Split previews discard same-container content measurements
- where: src/container-host/compute.ts:83 (applySplitPreview)
- scenario: Split one content-sized pane onto another in the same container. Both measurements are already registered with the host, but the provisional group's strip layout sees items built from node records alone, so it uses fallback extents. Once the group observes the same panes, it lays them out using their actual content sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split preview bypasses the measured layout item adapter
- confidence: sure

## A persisted null state is replaced by the strategy's initial state
- where: src/container-host/state.ts:113 (currentState)
- scenario: A strategy uses null to represent a selection cleared by a command, and initialState returns the default selected item. The store persists null, but the next layout reseeds the default, restoring the selection immediately. The store documents undefined as the absent-state value, and null is valid JSON state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback conflates a stored value with absent state
- confidence: sure

## Empty layouts share mutable result collections between hosts
- where: src/container-host/compute.ts:27 (EMPTY)
- scenario: A headless adapter adds a fallback rect to the mutable placements map of a layout returned before measurement. A separate unmeasured host then reports that foreign rect as its own. The public layout type exposes mutating map and array methods and declares no readonly ownership contract.
- evidence: read
- severity: low
- fix: src/container-host/types.ts
- size: design
- cause: shallow copies expose shared mutable defaults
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

<!-- done: 15 findings, files read: 10 -->
