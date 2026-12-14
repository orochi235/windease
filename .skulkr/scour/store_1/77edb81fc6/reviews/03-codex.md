## Disabling pinning announces completion while children still hold pins
- where: src/store/container.ts:175 (setAllowsPinning)
- scenario: A container has a pinned child, and a container.allowsPinningChanged listener saves the store on policy changes. When pinning is disabled the listener observes allowsPinning false alongside the child's old pin. A synchronous truth listener should see the completed opt-out.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: policy event emitted before pin cleanup
- confidence: sure

## A focus listener can make a queued raise throw after focus changes
- where: src/store/focus/focus.ts:31 (focusNode), src/store/focus/focus.ts:82 (raiseIn)
- scenario: A desktop has raise enabled and two windows. A node.transitioned listener docks the newly focused back window in another container. The original focusNode call then tries to raise that window in its old desktop and throws pin-nonmember after both focus and the move have committed. It should skip the obsolete raise.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raise targets captured before synchronous callbacks
- confidence: sure

## Successor policy can focus a window inside a hidden container
- where: src/store/focus/succession.ts:36 (succeedFocus)
- scenario: Hide a group containing a visible window B, then close focused window A in another group. A policy returning B passes validation because B's own lifecycle is visible. The store focuses a window the user cannot see instead of falling back to an eligible successor.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: policy eligibility ignores ancestor visibility
- confidence: sure

## Hidden and destroyed tabs can leave keyboard focus on a different tab from the one shown
- where: src/store/lifecycle.ts:147 (hideNode), src/store/lifecycle.ts:179 (unregisterNodeInner)
- scenario: A stack has three visible focus-capable tabs A, B, C, with B active and focused and fallback set to 'prev'. Hiding or closing B sets activeId to A while built-in focus succession selects the next sibling C. The stack renders A while the store gives keyboard focus to its unplaced sibling.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/focus/successor.ts
- size: function
- cause: tab fallback and focus succession choose independently
- confidence: sure

## Children registered by the stack's registration listener override its declared active tab
- where: src/store/lifecycle.ts:71 (registerSnapshotNode)
- scenario: A node.registered listener builds a new stack's children A then B as soon as the stack is registered with activeId A and show 'dropped'. Both child registrations happen in the stack's creation task, before any explicit activeId write, but they activate B because the stack is marked as populating only after the listener returns.
- evidence: read
- severity: low
- fix:
- size: line
- cause: population flag set after registration callback
- confidence: sure

## A successor removed during blur can abort a close or leave a hide half-complete
- where: src/store/focus/succession.ts:40 (succeedFocus)
- scenario: Closing focused A chooses its next sibling B. A blur listener closes B as well, for example when both windows belong to the same editor session. The outer close calls focusNode on the now-missing B and throws after focus and B have changed, leaving A registered. With hideNode, A is already hidden when the same call throws. Succession should revalidate its candidate after blur.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: successor cached across synchronous blur listeners
- confidence: sure

## Removing a destination during release leaves children parented to a missing node
- where: src/store/move/move-node.ts:62 (moveNode), src/store/move/move-nodes.ts:100 (moveNodes)
- scenario: While moving panels into a temporary dock, a transit-release listener closes that dock. The outer move continues from preflight, removes the panels from their source order, writes the deleted dock's ID into their memberships, and emits node.moved. Destination insertion silently skips the missing container, so the panels become unreachable from the tree.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: design
- cause: mutable tree exposed to callbacks between validation and commit
- confidence: sure

## Batch moves can split a selection across a pin even when a contiguous run fits
- where: src/store/move/move-nodes.ts:138 (moveNodes)
- scenario: A container has six children, with one pin at index 3. Move its first three children as a batch to index 2 in the same container. They land at indexes 2, 4 and 5, straddling the pin, although the run could stay together at indexes 0 through 2.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: pin routing can fall back to nonconsecutive slots
- confidence: sure

## A cascade can orphan a replacement child registered during teardown
- where: src/store/lifecycle.ts:182 (unregisterNodeInner)
- scenario: A host maintains a placeholder tab in empty stacks by responding to node.unregistered. When the host closes a stack, removal of its last tab triggers the listener, which successfully registers a placeholder under the still-registered stack. The cascade uses its earlier descendant list, so it deletes the stack while leaving the new placeholder registered with a missing parent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pending cascade accepts new descendants after enumeration
- confidence: sure

## Bulk child-order changes leave immediate layout reads stale
- where: src/store/move/reorder.ts:114 (setChildOrder)
- scenario: In an unthrottled store, read a strip's ContainerHost layout, reverse its two unpinned children with setChildOrder, and immediately read the layout again. The second read returns the old placements until the subscription microtask because there is no synchronous order event. The same immediate read after reorderInParent sees the new positions.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/container-host/wire.ts
- size: function
- cause: bulk reorder has no synchronous cache invalidation
- confidence: sure

## Ensuring an existing container throws under an arrange lock
- where: src/store/container.ts:116 (ensureContainer)
- scenario: A host idempotently calls ensureContainer on the same node after arranging or restoring it. If it already has a container and lock.arrange, the lock check throws before the promised no-op. The call should succeed without touching the existing container.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mutation guard precedes no-op check
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/reorder.ts

<!-- done: 11 findings, files read: 10 -->
