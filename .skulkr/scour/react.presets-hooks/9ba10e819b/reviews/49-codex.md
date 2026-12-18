## A renderer inside closed details can take geometry ownership from a visible renderer
- where: src/react/focus/usePublishGeometry.ts:49 (isConcealed)
- scenario: Mount a second view of the same placed container inside the body of a closed details element. Its shell still computes to display:block and visibility:visible, so it takes ownership and replaces the displayed view's child positions with its own projections despite having no rendered box. FocusProvider can still find the visible view's wrappers, then use the closed view's geometry to score them. Closing an already mounted details also needs to invalidate ownership.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: geometry ownership ignores closed details and does not observe the open attribute
- confidence: sure

## Changing a slot assignment leaves placed geometry tied to the former scroller
- where: src/react/focus/usePublishGeometry.ts:221 (usePublishGeometry)
- scenario: A custom element has two named slots under scrollers at different offsets. Change the slot attribute of a placed pane's DOM wrapper while keeping its strategy placement and size. The next composed-tree scan would apply the new scroller's offset, but changing slot does not match the mutation filter and no slotchange listener is installed. A consumer reading useGeometrySource after reassignment sees the former position until an unrelated refresh.
- evidence: read
- severity: low
- size: function
- cause: composed slot changes do not invalidate placement offsets
- confidence: sure

## A separately mounted member keeps stale geometry after a viewport resize
- where: src/react/focus/usePublishGeometry.ts:248 (usePublishGeometry)
- scenario: Mount a member container with a fixed layout viewport inside a horizontally centered page region. Its store parent is mounted elsewhere or is not rendered, and the app consumes useGeometrySource under GeometryProvider without FocusProvider. Resizing the browser moves the member's DOM box without resizing it. The member has no window resize listener, so the reader retains the old position of its children until another event refreshes the registry.
- evidence: read
- severity: low
- size: line
- cause: resize invalidation is installed only by rendered store roots
- confidence: sure

## A measurement box retains inherited flex or grid display after leaving flow
- where: src/react/measure.tsx:63 (MeasuredContent)
- scenario: A strip contains a height-by-content Zone with display:flex, ordinary JSX content, and a registered strategy. Toggle the nested Zone from flow to placed while retaining its style and parent measurement. React preserves the measurement box. Its inline display:inherit survives because the effect stops writing and display was never part of the previous React style object. The placed Zone's measurement box still lays its ordinary content out in flex instead of using the normal measurement box's flow-root, so the same placed props can produce a different height depending on whether the Zone was previously in flow.
- evidence: read
- severity: medium
- size: function
- cause: imperative display override has no teardown
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 4 findings, files read: 5 -->
