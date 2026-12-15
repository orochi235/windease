## Viewport, content, scroll, and pointer bindings access the DOM inside core
- where: src/container-host.ts:363 (observe), src/container-host.ts:425 (observeNatural), src/container-host.ts:481 (observeScroll), src/container-host.ts:609 (observePointer)
- scenario: A React container without a fixed viewport calls the host's viewport observer, and a pointer-driven container calls its pointer observer. The core class constructs ResizeObservers, reads scroll offsets and DOM geometry, and installs DOM listeners. The core boundary in the brief requires those operations in a DOM adapter feeding the host's headless setters.
- evidence: read
- severity: medium
- fix: src/container-host-dom.ts, src/react/useContainerLayout.ts
- size: design
- cause: DOM bindings implemented on the core host
- confidence: sure

## Changing only an incoming item's layout data leaves the old drop preview cached
- where: src/container-host.ts:535 (setPreview)
- scenario: A headless caller previews a content-sized incoming tile with insertItem.natural set to 100×100, reads layout(), then reports 200×100 for that same tile at the same cell, cursor, and index. The equality check ignores insertItem and keeps the old preview even though both preview paths consume that data.
- evidence: read
- severity: medium
- size: function
- cause: preview equality omits insertItem
- confidence: sure

## A rejected placement patch can leave earlier panes resized
- where: src/container-host.ts:692 (#applyPlacements)
- scenario: A custom strategy returns a valid size patch for pane A and a patch containing pinned for pane B, for example by copying B's existing placement while changing its size. PlacementProposal permits the bag, and the host reaches store.patchPlacement on A before the store throws on B's reserved key. The transaction leaves A resized even though the gesture failed. For a controlled B the same patch can instead reach its owner as a proposed new pin.
- evidence: read
- severity: medium
- size: function
- cause: reserved placement keys are validated only during uncontrolled writes
- confidence: sure

## Destroy can leave cached pointer, scroll, and natural measurements visible
- where: src/container-host.ts:860 (destroy)
- scenario: Read a clean layout after scrolling an observed scroller or measuring a content-sized pane, then call destroy() and read layout() again on the reusable host. Teardown resets the observed inputs and clears measurements, but invalidation is disabled once destroyed and the old clean cache still reports the stale offset or measured pane size.
- evidence: read
- severity: low
- size: line
- cause: teardown leaves the layout cache valid
- confidence: sure

## An empty pane stays collapsed when the active drag becomes acceptable
- where: src/container-host.ts:562 (setDrag)
- scenario: With collapse({ dragTo: 200 }), start a drag that an empty sidebar's acceptPolicy initially refuses. While the drag is active, change that policy's answer through application state or replace the target's policy registration. The engine's live accepts callback now returns true, but subsequent hover notifications pass the same CollapseDrag object. The host skips rechecking, leaving a zero-width sidebar until an unrelated layout invalidation or the next drag.
- evidence: read
- severity: medium
- size: function
- cause: stable drag identity is treated as stable acceptance
- confidence: sure

## The fast preview drops the caller's reorder decision
- where: src/container-host.ts:987 (#compute)
- scenario: A grid with maxItems: 1 already contains two children. Preview one of them with reorder: false to require the capacity check. Grid's getDropPreview honors false when called directly, but the host omits the field and the grid infers true from the child's presence. The reverse also occurs when a host explicitly marks an item missing from the visible list as a reorder.
- evidence: read
- severity: low
- size: line
- cause: reorder omitted from the fast-path argument
- confidence: sure

## Split previews ignore the panes' size hints
- where: src/container-host.ts:933 (#applySplitPreview)
- scenario: Show a laid-out split preview in a 400px-wide slot for a pane with hints.minSize.w of 300px and an unconstrained pane. The preview runs the new strip with two bare IDs and shows 200px per half. The committed strip receives the original hints and honors the 300px floor, so the divider jumps when dropped.
- evidence: read
- severity: medium
- fix: src/layout/split-preview.ts
- size: function
- cause: projected split children lack layout hints
- confidence: sure

## The split preview can use a different axis than the committed group
- where: src/container-host.ts:933 (#applySplitPreview)
- scenario: Use a DragProvider splitConfig with axis: 'x' and drag onto a split edge that resolves to axis 'y'. The layout preview spreads splitConfig last and draws side-by-side panes. Store.splitInto writes the resolved axis last and commits vertically stacked panes.
- evidence: read
- severity: low
- fix: src/layout/split-preview.ts
- size: line
- cause: preview and commit give split configuration different precedence
- confidence: sure

## A successful split preview can be labeled as ordinary layout
- where: src/container-host.ts:1027 (#compute)
- scenario: A parent strategy places the supplied items and leaves the optional isPreview flag unset. The host still replaces the target slot with split halves, then returns isPreview: false. React uses that flag to identify the dragged preview child and render the split preview state, so geometry changes without the matching rendering state.
- evidence: read
- severity: medium
- size: line
- cause: host-generated split geometry depends on the parent strategy's preview flag
- confidence: sure

## A command can write state from a strategy that has already been replaced
- where: src/container-host.ts:807 (command)
- scenario: On a throttled store, publish a paged container, switch it to strip with setStrategy, then send a command of type 'next' before publication catches up. command reads the old published page strategy but writes its result into the current strip container, repopulating the state that setStrategy cleared. layout and affordance dispatch already select the new strategy from truth.
- evidence: read
- severity: medium
- size: line
- cause: published strategy selection followed by a truth mutation
- confidence: sure

## A newly promoted container can return a cached layout for its old leaf shape
- where: src/container-host.ts:281 (#wire)
- scenario: Create a headless host for a leaf, set its viewport, and read its empty layout. Promote it with ensureContainer and immediately read layout() again. The host misses the synchronous container.added event and returns its old snapshot until the store's deferred notification. A custom strategy that draws container-wide affordances with zero children cannot expose them on that read.
- evidence: read
- severity: low
- size: line
- cause: container.added missing from synchronous invalidation
- confidence: sure

## The constructor advertises automatic pruning for roots that can never prune
- where: src/constructors.ts:25 (CreateNodeInput)
- scenario: Create a root container with autoPrune: true, add a child, then move that child to another zone. The constructor accepts and stores the option, whose documented behavior is to remove the emptied container. Store.coalesceParent deliberately skips roots, so the empty root stays registered. The option's contract needs to describe or enforce its membership requirement.
- evidence: read
- severity: low
- size: design
- cause: membership-only option exposed without its prerequisite
- confidence: sure

## A seam can restore placement into a pane that has moved to another container
- where: src/container-host.ts:679 (writePlacement)
- scenario: Start an overshoot-hide seam gesture, which captures the row's original sizes, then move one of the captured siblings to another container while keeping the victim and its seam in place. If the moved sibling's size changed, committing the hide asks writePlacement to restore it. The host patches that sibling in its new parent, even though the capture describes its old row. The regular proposal path already checks current membership before applying patches.
- evidence: read
- severity: medium
- size: function
- cause: direct gesture writes omit the child membership check
- confidence: sure

## A persisted null strategy state is replaced by the initial state on read
- where: src/container-host.ts:849 (#currentState)
- scenario: A custom strategy uses a selected ID or null as its state, seeds the first item, and returns null from a clear-selection command. The store accepts and persists null, but the next host layout or gesture calls initialState again and treats the first item as selected.
- evidence: read
- severity: medium
- size: line
- cause: nullish fallback treats persisted null as absent state
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/container-host.ts
<!-- done: 14 findings, files read: 6 -->
