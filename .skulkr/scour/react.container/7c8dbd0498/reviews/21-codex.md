## Replacing a chrome handler can violate React's hook order
- where: src/react/NodeRenderer.tsx:54 (ChromeSlot)
- scenario: Render a pane with a chrome handler that calls useState, then switch the same kind to a different handler that calls useState followed by useEffect (for example when changing editor modes) → React runs both handlers as the same ChromeSlot fiber and throws for the changed hook count. Switching handlers should safely mount the new handler.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: slot identity tracks kind but the slot directly invokes interchangeable hook-bearing handlers
- confidence: sure

## Flow reordering can leave a dragged pane on the wrong side of its neighbor after a raise
- where: src/react/Container.tsx:461 (StoreContainer)
- scenario: Start with flow slots A, B, C and raise A, making the store order B, C, A while leaving the slots unchanged. Drag B after C so the committed order becomes C, B, A → the handler inserts B before A in the slot list, producing B, A, C. B should be visually after C.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reorder uses a successor from depth order to place a pane in a different visual order
- confidence: sure

## A floating window slips away from the grab point when dragged off a sticky fill pane
- where: src/react/AffordanceHandle.tsx:305 (AffordanceHandle.onPointerDown)
- scenario: Use `floatingStrategy(gridStrategy)` with `snap: 'fill'` and a sticky grid column. Fill a window into the column, scroll it 80px past its original position, then grab the middle of the displayed window and drag it clear of the pane → the grab ratio includes the 80px sticky displacement because the pointer uses the displayed handle and childRect uses the original placement. The free window jumps away from the point held by the pointer as it shrinks.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: line
- cause: grab ratio mixes displayed and unscrolled coordinates
- confidence: sure

## A flow container with raising enabled displays the wrong order after setChildOrder
- where: src/react/Container.tsx:455 (StoreContainer)
- scenario: Render A, B, C, D in a flow container with `raise: 'click'`. Before any raise, call `store.setChildOrder(parentId, [D, C, B, A])` → the store has the requested order but the DOM displays B, C, D, A. The setter emits for D, C, B, A in that sequence after replacing the whole order, and processing each as a single move before its successor gives the wrong permutation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a bulk permutation is replayed as independent moves against successors that are still changing slots
- confidence: sure

## A partial child render can reorder panes whose JSX order stayed fixed
- where: src/react/ParentContext.tsx:63 (useChildRegistry.snapshot)
- scenario: Put two unranked panels A then B in a Zone, with A memoized under a stable LayoutScope value so it can skip the render. Change B's title during a parent render and leave the JSX positions fixed → reset clears both observations, only B reports its position during render, and snapshot supplies B then A to the default child sort. Changing a title should leave the order A then B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: a partial list of render observations is treated as a prefix of the full sibling order
- confidence: likely

## Bury overshoot can lose pixels across pointer events before React commits new bounds
- where: src/react/AffordanceHandle.tsx:186 (AffordanceHandle.advanceBury)
- scenario: Drag a strip seam with a 24px bury threshold and 10px of travel left. Deliver moves of 25px and 15px before React commits an updated handle → the store reaches the clamp on the first move, but both moves subtract the same 10px of available travel. The gesture counts 20px of overshoot and misses the bury even though the pointer traveled 30px past the clamp.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: overshoot uses rendered bounds while resize dispatch reads live layout
- confidence: sure

## A dropped pane appears at the end of a raised flow container regardless of its insertion slot
- where: src/react/Container.tsx:603 (StoreContainer)
- scenario: Render A and C in a flow container with `raise: 'click'`, then drop B from another container between them → the destination's store order becomes A, B, C, but its DOM slots become A, C, B. The surviving slots are kept and the incoming pane is appended, even though the user dropped on an interior seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the flow slot cache applies same-parent reorder events and appends new members without reading their insertion slot
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 7 findings, files read: 6 -->
