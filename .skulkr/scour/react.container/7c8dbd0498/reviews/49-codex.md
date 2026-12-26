## Memoized portaled panes can stay in their old store order after a JSX reorder
- where: src/react/ParentContext.tsx:159 (useChildRegistry.compareOrder)
- scenario: In the sibling-order test's flow zone, render the panels in one portal outside the zone and wrap each Panel in React.memo. Reorder the keyed portal children from a,b to b,a without changing panel props. React moves the DOM, but the registry observes only the zone and its internal shadow roots. Neither memoized panel reports, and compareOrder has no outside entries to move, so childOrder remains a,b. The same path puts a newly prepended c after a,b when c alone reports.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: portal order inferred from layout effects instead of DOM order
- confidence: sure

## A nested store can drag a same-ID pane in the outer store
- where: src/react/Provider.tsx:13 (StoreScope)
- scenario: Under an outer Provider and DragProvider, mount an inner Provider with a different store and a visible pane whose ID also exists in the outer store. Render a DragHandle in the inner pane without an inner DragProvider. StoreScope changes useStore but leaves the outer DragContext in scope. useDragHandle validates the inner pane through useStore, then passes its ID to the outer controller. Dragging the inner handle and dropping on an outer target moves the outer pane.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useDropTarget.ts
- size: design
- cause: drag controller context can cross a store boundary
- confidence: sure

## Releasing a modifier flushes an in-progress keyboard resize report
- where: src/react/AffordanceHandle.tsx:859 (AffordanceHandle.onKeyUp)
- scenario: Focus a strip separator, hold Shift and an along-axis arrow, and release Shift while continuing to hold the arrow. The Shift keyup emits seam.resized while the arrow is still repeating. Further repeats resize the pane again and releasing the arrow emits a second report. The README promises one report when the resize key comes up.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize report flushes on any keyup
- confidence: sure

## A resize cut short can report a replacement pane as resized
- where: src/react/AffordanceHandle.tsx:118 (emitResize)
- scenario: Drag a strip seam far enough to resize a pane, then have the app replace that pane with a fresh registration at the same ID and under the same parent before pointerup. The handle ends the old press when it sees the registration change, but emitResize checks only that the ID still belongs to the parent. A listener using the README's save-on-resize pattern reads and saves the new pane's placement as if the gesture had resized it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: report filters against ID and parent without registration identity
- confidence: sure

## Keyboard hide can undo a newer app resize of a pane the seam only held
- where: src/react/AffordanceHandle.tsx:440 (AffordanceHandle.revalidateKeyboardPress)
- scenario: Use the squeezed 400px strip from seam-resized.test.tsx with overshoot set to hide. Take the b/main seam to b's floor with Home. That resize holds a at its drawn width, outside the seam's affects list. While the separator stays focused, the app changes a's width to 140px, leaving b at its 100px floor. Push left to arm b and confirm with Enter. Revalidation skips a because it was held rather than resized, but commitBury restores a's pre-gesture width over the app's 140px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: settled-size checks omit held panes that hide restores
- confidence: likely

## A clamped move key can announce a later unrelated window move
- where: src/react/AffordanceHandle.tsx:794 (AffordanceHandle.onKeyDown)
- scenario: Focus a desktop window's move handle and press toward the edge while the window is already clamped. stepKeyboard returns true when the live affordance accepts dispatch, even when the window remains in place. The code stores the original coordinates as a pending keyboard move. If the app later repositions the window while the handle still has focus, the live region announces that change as the landing of the earlier key press. After a successful key move, landed also remains true across further unrelated moves until blur.
- evidence: read
- severity: low
- fix:
- size: function
- cause: movement announcement uses persistent coordinate comparison without a confirmed key write
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
