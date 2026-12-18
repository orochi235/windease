## A measured preset keeps its flow display after switching to a placement strategy
- where: src/react/measure.tsx:63 (MeasuredContent)
- scenario: Nest a content-height Zone with `hints.render: 'flow'` and `style.display: 'grid'` inside a placed Zone, then switch the inner Zone to placed mode with a strategy while keeping its sizing hint. The same measurement div goes from `inheritLayout` to ordinary measurement, but the layout effect leaves its manually applied inline `display: inherit` in place. It continues to act as a grid instead of using the measurement box's stylesheet `display: flow-root`, which changes how its contents contribute to the measured height.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: function
- cause: effect-owned inline display has no cleanup
- confidence: sure

## Reassigning a placed pane between shadow slots leaves its scroll offset stale
- where: src/react/focus/usePublishGeometry.ts:219 (usePublishGeometry)
- scenario: Put a placed pane in a web component with two named slots inside separate scroll regions, one already scrolled. Change the pane's `slot` attribute without scrolling or running a React render. `scrolledSlots` reads the slot assignment when called, but this publisher listens only for scroll on shadow roots and ignores `slot` and `name` mutations. GeometryProvider keeps reporting the pane with the old region's scroll offset until a separate event triggers a refresh.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: composed slot changes do not invalidate placed geometry
- confidence: sure

## A member-only view keeps stale child geometry after a responsive inset change
- where: src/react/focus/usePublishGeometry.ts:248 (usePublishGeometry)
- scenario: Mount a fixed-viewport Container for a member node in a separate view, with no store root Container mounted in that window. A media query changes the shell's padding or border inset on window resize without changing its outer size. Its child rects retain the old inset: this publisher binds resize refresh only for parentless nodes, and the element binding's observer only checks whether the bound element changed. Geometry consumers outside a FocusProvider refresh continue to get the old rects.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: line
- cause: window resize refresh is restricted to store roots
- confidence: sure

## A duplicate inside closed details can claim a visible view's geometry
- where: src/react/focus/usePublishGeometry.ts:51 (isConcealed)
- scenario: Mount two Container views for the same root, with the second inside the body of a closed `details`. The closed body suppresses layout of the second view while its computed display and visibility can still be normal. The second publisher is deemed eligible and takes ownership, replacing the visible view's root and pane rects with rects based on its suppressed box. Toggling `open` is also absent from the publisher's attribute invalidation list.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: concealment ignores closed disclosure bodies
- confidence: sure

## Nesting two views of one root can repeatedly transfer geometry ownership
- where: src/react/focus/usePublishGeometry.ts:187 (usePublishGeometry)
- scenario: Inside GeometryProvider, render a Zone with an explicit root id and put a store-driven Container for that same id inside it, for example to render the Zone's store children through a custom chrome map. Once the Zone owns the root, the nested Container becomes eligible and replaces the root's owner token. The nested token then fails its own inherited ownership check because replacing the token invalidated its ancestor. Refresh removes the nested token, another refresh restores the Zone, and the nested Container is eligible to take it again. Each ownership change queues another microtask, so the page can get stuck refreshing geometry.
- evidence: read
- severity: high
- fix: src/react/focus/usePublishGeometry.ts
- size: design
- cause: nested publishers compete for the same key while requiring ancestor ownership
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 5 findings, files read: 5 -->
