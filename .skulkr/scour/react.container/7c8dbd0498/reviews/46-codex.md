## A nested Provider carries an outer store's parent ID into its own store
- where: src/react/Provider.tsx:32 (Provider)
- scenario: Mount an auto-owned Provider inside an outer Zone to present an isolated windease tree and render a Zone with no parentId inside the inner Provider. The inner Zone inherits the outer Zone's ParentContext, attempts to attach to that ID in the newly created store, and fails registration because the parent is missing. The inner Zone should register as a root of the inner store.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx
- size: design
- cause: store and parent scopes cross different boundaries
- confidence: sure

## A failed keyboard resize leaves the seam's previous destructive arm active
- where: src/react/AffordanceHandle.tsx:591 (AffordanceHandle.onKeyDown)
- scenario: A custom resize strategy with bury support throws from reduce for a reverse step. Arm the bury at the limit, then press the reverse arrow. The dispatch rolls back, but unlike the pointer path the keyboard path propagates the error without ending the gesture. Focus stays on the handle and Enter still commits the earlier bury, even though the user reversed direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing keyboard dispatch error cleanup
- confidence: sure

## An in-flight resize can continue against a replacement strategy
- where: src/react/AffordanceHandle.tsx:92 (samePress)
- scenario: While dragging a seam in a store-driven Container, replace the strategy implementation in StrategyRegistryProvider under the same registry name. Two implementations can expose the same seam ID, kind and panes while using different snapping or units. The host switches to the new implementation, but the default handle retains its key and accepts the same press, including the old press snap and grab offset. The next pointer move resizes through the replacement strategy using the previous strategy's gesture origin. A replacement should end the old press.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/useContainerLayout.ts
- size: design
- cause: press identity tracks the registry name alone
- confidence: sure

## A pane omitted from the shadow tree can block the ordering of slotted siblings
- where: src/react/ParentContext.tsx:103 (compareComposedOrder)
- scenario: Render three keyed panel shells A, B and C in the light DOM of a web component inside a Zone. Assign A and C to different shadow slots and leave B unmatched. Start with the slots in A, C order, then reverse the slots without changing light DOM order. The registry includes B among the shells it sorts because composedParent follows its light DOM parent. B compares equal to either shadow slot through the disconnected branch, so a sort of [A, B, C] can leave A before C even after the slot order changes. The registry should reorder the assigned panes and keep the unmatched pane in its fallback slot.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: unmatched light DOM participates in a non-transitive composed order
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
