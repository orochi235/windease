## A fitted container loses its scale when its style supplies a transform
- where: src/react/container/store.tsx:264 (StoreContainer)
- scenario: Fit a 400 px design into a 200 px frame and pass style={{ transform: 'translateY(4px)' }} to position it. The authored transform replaces the derived scale, leaving a 400 px box cropped inside the frame even though the layout reports scale 0.5. The fitted scale and the authored transform need to coexist.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts
- size: design
- cause: authored and fitted transforms share the same CSS property
- confidence: sure

## A desktop button can act on a replacement pane while the old pane is still displayed
- where: src/react/affordances.tsx:674 (ClickAffordance)
- scenario: In a throttled store, replace a visible desktop window with a new registration that reuses its ID while publication is delayed. Press and release the old window's Close button during that delay. Pointerdown and click both read the new lifecycle from truth, so the stale button passes the press check and dispatches Close to the replacement if its desktop control has the same ID. A button still displayed for the old registration should refuse the press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press identity comes from truth at input time instead of the rendered control
- confidence: likely

## An animated inset clip leaves the workspace seam active in the clipped region
- where: src/react/Workspace.tsx:377 (Workspace)
- scenario: Give a workspace root clip-path: inset(0) and transition: clip-path 200ms, then switch its clip to inset(0 0 50% 0). The style mutation and React commit measure near the start of the transition. The root's border box never resizes, so nothing measures the final inset and the seam still intercepts input in the clipped lower half. This concerns stale rectangular geometry, even though inset itself is supported exactly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry observer misses clip transitions
- confidence: sure

## A zoomed workspace can reuse the previous store's intrinsic dimensions
- where: src/react/Workspace.tsx:300 (Workspace)
- scenario: Swap the Provider's store while a workspace with intrinsic height is zoomed. Let both stores have a zoomed root named main, but give the second store a shorter unzoomed arrangement. The footprint record says main was measured in flow, so the new store skips that measurement and keeps the old store's contain-intrinsic-size until unzoomed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom footprint is keyed only by root ID
- confidence: sure

## A stable ref can move to another live element while its layout binding stays on the old one
- where: src/react/container-layout/binding.ts:49 (useElementBinding)
- scenario: Pass an object ref for a viewport or scroller and let a child component switch the ref between two permanently mounted divs of the same size using its own state. The component running the binding hook does not commit, and the old div does not resize or detach, so the binding keeps measuring or listening to the old div until an unrelated render.
- evidence: read
- severity: low
- fix: src/react/container-layout/layout.ts, src/react/container/props.ts
- size: design
- cause: element replacement is inferred from owner commits and old-element resize
- confidence: sure

## Keyboard navigation looks up the wrong layout when two views share a scroller
- where: src/react/container-layout/layout.ts:220 (useDropContainerLayout)
- scenario: Render the same parent in two store-driven Containers with different fixed viewports inside one scroll wrapper, and pass that wrapper as scrollRef to both. Both hosts register under the same element and parent ID. The second overwrites the first, so Arrow navigation from a pane in the first view uses the second view's strategy context. Removing the second view deletes the mapping and leaves the first view unregistered. The pane's own layout box should identify its view.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx, src/react/container-layout/binding.ts
- size: function
- cause: host lookup uses the viewport element instead of the pane's layout surface
- confidence: sure

## A change on one overflow axis can also shift the other scroll axis
- where: src/react/container-layout/overflow.ts:251 (compensatedScroll)
- scenario: In an RTL desktop scroller, widen positive horizontal overflow by 100 px while a render also introduces a top overflow margin. The top-margin change calls compensation for both axes. With zero horizontal margin delta, the reversed horizontal branch still subtracts the new range from the old one and moves scrollLeft by -100 px. No horizontal origin margin moved, so the browser's horizontal scroll position should remain as it was.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reversed-axis compensation responds to range changes without a margin change
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/overflow.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts
<!-- done: 7 findings, files read: 14 -->
