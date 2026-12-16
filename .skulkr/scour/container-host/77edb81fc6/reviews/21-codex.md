## Measuring max-content width removes an inline important declaration
- where: src/container-host/dom.ts:24 (maxContentWidth)
- scenario: A headless-to-DOM binding observes a content wrapper whose inline style pins its width with `style.setProperty('width', '100%', 'important')`. The measurement saves only the value and restores it through the width setter, which drops the priority. A competing important stylesheet rule can then permanently change the wrapper's width.
- evidence: read
- severity: low
- size: line
- cause: CSS declaration priority discarded
- confidence: sure

## Max-content measurement stays stale when typography changes without resizing the observed box
- where: src/container-host/dom.ts:144 (observeNatural)
- scenario: A width-by-content pane is capped and its single-line label still fits on one line after a theme toggles the label's letter spacing via a class. The wrapper and shell keep their dimensions and the text nodes stay unchanged. Neither resize observer nor the child-list/text observer recomputes the intrinsic width, so the pane can use the wrong width after the cap is lifted.
- evidence: read
- severity: medium
- size: function
- cause: max-content invalidation misses style-driven intrinsic size changes
- confidence: sure

## A stationary pointer keeps old layout coordinates after a resize moves the observed element
- where: src/container-host/dom.ts:203 (observePointer)
- scenario: A pointer-sensitive layout sits in a centered container. The browser window resizes or a sibling expands, shifting the container while the mouse remains over it. Neither a scroll nor a class/style mutation on the observed ancestor chain is required. Even a viewport-driven layout rerun consumes the old local point until the mouse moves.
- evidence: read
- severity: medium
- size: function
- cause: pointer reprojection misses geometry changes from layout
- confidence: sure

## An unsplit preview caches the promoted pane's old geometry
- where: src/container-host/wire.ts:132 (wire)
- scenario: Drag one child out of a two-child auto-unsplit group into its grandparent. The grandparent host previews the remaining child using its own sizing hints in the group's slot. Change that survivor's preferred size while the drag is parked. The survivor is neither a direct child nor the preview source, and replacing its node record leaves the source's ancestor records unchanged. The cached preview still uses the old sizing hints until an unrelated invalidation.
- evidence: read
- severity: medium
- size: function
- cause: projected survivor missing from preview dependencies
- confidence: sure

## Destroying the source host leaves its measurement in a peer's cached preview
- where: src/container-host/host.ts:324 (destroy)
- scenario: A destination previews a content-sized pane using the source host's natural measurement. A binding switches the source to a different host without moving the pane in the store. Destroying the old host clears the measurement and unregisters it without notifying the destination, which keeps rendering the former width even if the replacement host has no measurement.
- evidence: read
- severity: low
- size: function
- cause: bulk measurement removal bypasses peer invalidation
- confidence: sure

## Controlled placement mishandles an ordinary JSON key that uncontrolled placement preserves
- where: src/container-host/placement.ts:45 (patchedPlacement)
- scenario: A custom strategy imports placement metadata from JSON and proposes a patch with an own `__proto__` key. On an ordinary placement bag the bracket assignment calls the inherited setter instead of adding the metadata key. The controlled owner receives a different bag, or no callback at all, while the store's Map-based merge can preserve the key on the uncontrolled direct-write path.
- evidence: read
- severity: low
- size: function
- cause: inherited setter used during placement merge
- confidence: sure

## A same-ID strategy round trip lets a pending gesture write into the new installation
- where: src/container-host/strategy-calls.ts:248 (dispatchAffordance)
- scenario: A seam emits two placement patches, so the host opens a transaction. A transaction.begin subscriber switches the parent to another strategy and back to the original ID, resetting its state. The host's guard still sees the same node lifecycle, strategy ID and registry object, and applies its old patches and any prepared state to the new installation.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: strategy identity check omits installation identity
- confidence: sure

## Locking a nested source group leaves an ancestor's prune preview stale
- where: src/container-host/wire.ts:187 (wire)
- scenario: An outer container previews moving a pane out of two nested auto-pruning groups, each with only one child. While the drag is stationary, set destroy lock on the innermost group. The pending drop would now leave both groups alive, but the lock listener only checks the target, its immediate children, the dragged pane, and arrange changes above the target. The store subscriber would detect the changed source ancestor on its next tick, but a layout read immediately after setLock returns the cached preview of both groups disappearing.
- evidence: read
- severity: medium
- size: function
- cause: synchronous lock invalidation omits the tracked departure chain
- confidence: sure

## A same-strategy configuration change can commit a resize on the old axis
- where: src/container-host/strategy-calls.ts:248 (dispatchAffordance)
- scenario: In a horizontal strip with neighbor resizing, a transaction.begin listener updates the strip to vertical. The host validates the old horizontal proposals before opening the transaction. Its final guard still accepts the same strategy and applies width patches to a strip that now lays out by height. The stale gesture should be discarded.
- evidence: read
- severity: medium
- size: function
- cause: prepared gesture does not validate the configuration it read
- confidence: sure

## Raise preservation continues writing desktop positions after the strategy changes
- where: src/container-host/strategy-calls.ts:96 (holdRaisedPlacement)
- scenario: Raising a window in a desktop cascaded across several panes proposes explicit positions for more than one pane. The first pane's placement-change subscriber switches the parent to strip. That strategy change preserves the childOrder array, so the remaining desktop position writes still run on the strip's children.
- evidence: read
- severity: medium
- size: function
- cause: raise write guard checks order identity alone
- confidence: sure

## Resubmitting a mutated preview input leaves the old preview on screen
- where: src/container-host/inputs.ts:87 (setPreview)
- scenario: A headless drag binding keeps a typed LayoutPreview and updates its insertIndex and cursor in place on successive pointer samples before calling setPreview. The host holds the same object as its previous value, so the equality check sees the new values on both sides and keeps the old layout cache. Taking a snapshot of the submitted values would let the next call detect the change.
- evidence: read
- severity: medium
- size: function
- cause: cached preview input aliases caller-owned mutable data
- confidence: sure

## A pending resize can patch a replacement pane that reuses the same ID
- where: src/container-host/placement.ts:159 (applyPlacements)
- scenario: A strip's neighbor resize validates patches for two panes. A transaction.begin subscriber synchronously replaces one of the panes with a new node under the same parent and ID. The commit checks only its parent and ID, so it applies the destroyed pane's computed size to the replacement and changes the sibling as well.
- evidence: read
- severity: medium
- size: function
- cause: pending placement writes omit child lifecycle identity
- confidence: sure

## A child filter that reads focus keeps its old selection after focus moves
- where: src/container-host/wire.ts:141 (wire)
- scenario: An unthrottled headless binding uses the declared includeChild predicate to lay out only the focused child, then calls store.focusNode on another child. The predicate reads each child's focus machine, yet the host ignores all non-lifecycle transition events. Both children keep their parent and the container reference stays the same, so the fallback store subscriber does not invalidate either.
- evidence: read
- severity: medium
- size: line
- cause: child-filter invalidation ignores focus transitions
- confidence: sure

## Pointer tracking misses scrolls across a shadow boundary
- where: src/container-host/dom.ts:197 (observePointer)
- scenario: A web-component binding observes a layout element in a shadow root and scrolls a wrapper inside that root while the pointer stays over the layout element. The wrapper's scroll event reaches neither the layout element's own listener nor the document listener because the event does not cross the shadow boundary. Layout continues using the local coordinates from before the scroll.
- evidence: read
- severity: medium
- size: function
- cause: ancestor scroll listener is rooted at the document
- confidence: sure

## A destroyed host still writes placement and bypasses its former owner
- where: src/container-host/host.ts:274 (writePlacement)
- scenario: A binding queues a positioning write for a controlled pane and replaces its ContainerHost before the callback runs. The pane remains in the same store and parent. The callback calls writePlacement on the destroyed host, whose control map is now empty. The obsolete write reaches the store directly instead of being ignored or routed through the live owner.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: line
- cause: direct placement write omits the destroyed-host guard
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
