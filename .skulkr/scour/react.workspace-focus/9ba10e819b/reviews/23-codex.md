## The React gesture adapter hides asynchronous undo transactions from the synchronous guard
- where: src/react/useGesture.ts:34 (useGesture)
- scenario: Supply a labeled undo adapter that awaits an asynchronous preparation before calling its callback. An async method satisfies the declared void-returning transact signature. The core Gesture rejects that method when passed directly, but the hook discards its Promise. Release silently cancels before the awaited callback can commit, and a rejection from the adapter can go unhandled.
- evidence: read
- severity: medium
- size: line
- cause: discarded transaction return value
- confidence: sure

## A ref target that mounts independently can leave its container unmeasured
- where: src/react/useContainerLayout.ts:135 (useElementBinding)
- scenario: A component uses the exported useContainerLayout hook with an automatic viewport and passes its viewport ref to a child that shows the viewport after loading, using its own state. The hook's component commits while the ref is null. The binding installs no observer, and attaching the object ref in the child does not rerender the hook's component. The layout keeps a null viewport until an unrelated render. The same gap occurs if the child removes the viewport for a commit and then replaces it.
- evidence: read
- severity: medium
- size: design
- cause: ref changes are detected only by owner commits or an existing element observer
- confidence: sure

## Logical margins can be overwritten when direction is explicitly inherited
- where: src/react/useContainerLayout.ts:581 (useOverflowExtent)
- scenario: Place a scrolling desktop in an RTL UI with container style `{ direction: 'inherit', marginInlineEnd: 24 }` and drag a window past the left edge. In RTL the declared inline-end margin is the physical left margin. The hook reads the computed RTL direction but then substitutes the literal 'inherit' from the prop, treats inline-end as the right side, and adds its own physical left margin and scroll compensation. The declared left margin should suppress both. Explicitly inheriting a vertical writing mode has the corresponding axis-selection problem.
- evidence: read
- severity: medium
- size: line
- cause: unresolved CSS values override computed axes
- confidence: sure

## The zoomed scroll frame clips authored borders and padding
- where: src/react/useContainerLayout.ts:601 (zoomedScrollFrame)
- scenario: Render a store-driven Container with a fixed 400 by 300 viewport, a scrollRef, a 2px border in its style, and view scale 0.5. The content-box Container's outer border box scales to 202 by 152, but the added overflow-clip frame measures 200 by 150. Its right and bottom borders disappear, and the frame also cuts through the last row and column of the scaled content. At scale 1 there is no clip frame and the scroller can show the complete box.
- evidence: read
- severity: medium
- size: function
- cause: clip extent excludes box chrome
- confidence: sure

## Children waiting for a first promotion miss an imperative promotion
- where: src/react/useNodeBinding.ts:251 (useNodeBinding)
- scenario: Render a leaf Panel with `lock={{ arrange: true }}`, then declare a container on it and mount a nested Panel in the same update. The lock defers the promotion and the child waits. A host can subsequently promote the parent with `store.ensureContainer(id, 'strip', {}, { force: true })`. The waiting child never listens for `container.added` on this path, and the parent's later insertion effect skips the branch that wakes waiters because the capability already exists. The child stays absent or throws on a subsequent layout effect, even though the parent is now ready.
- evidence: read
- severity: medium
- size: function
- cause: first-registration waiters wake only on declarative promotion
- confidence: sure

## Abandoned pane renders retain their IDs in the parent's child registry
- where: src/react/useNodeBinding.ts:381 (useNodeBinding)
- scenario: A long-lived Zone contains an independently updated Suspense subtree that opens a Panel for the selected document. The Panel renders before a Suspense child finishes loading. If the user changes selections before loading finishes, React can abandon that keyed Panel and start another one while the Zone itself never renders. Every attempted ID is added to the shared registry during render. The abandoned Panels never run the cleanup that forgets them, so distinct selections can grow the observation set indefinitely until the Zone itself renders again.
- evidence: read
- severity: low
- fix: src/react/ParentContext.tsx
- size: design
- cause: render-time registry writes have no cleanup for abandoned renders
- confidence: likely

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 6 findings, files read: 8 -->
