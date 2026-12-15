## Two renderers can publish a mixed geometry snapshot for one root
- where: src/react/focus/usePublishGeometry.ts:204 (usePublishGeometry)
- scenario: Mount two `Container` views of the same root under one geometry provider, with a wide viewport placing A and B and a narrow viewport placing only A. When the wide view publishes first and the narrow view publishes last, the narrow view takes the root and A, but B's wide-view rect remains because the narrow view never owned it and the wide view is not subscribed to loss of ownership in a way that clears it before the commit. The registry can expose the narrow root and unplaced list alongside the wide B rect. With one root rect per ID, the child rects and unplaced list should describe that same renderer.
- evidence: read
- severity: low
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: root, child and unplaced entries have independent ownership
- confidence: likely

## Placed focus geometry rounds fractional borders to whole pixels
- where: src/react/focus/usePublishGeometry.ts:243 (usePublishGeometry)
- scenario: Give a placed container a 1.5 CSS pixel left border in a browser that preserves that used border width, for example at device pixel ratio 2. The absolute child starts at the padding edge, but the projection uses the integer `clientLeft` and consults the computed fractional width only when that integer is zero. The focus rect is displaced by the rounding error, which is magnified by a zoomed view. The projection should retain the fractional border along with any scrollbar inset, as `layoutPointIn` does.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: line
- cause: rounded client inset takes precedence over the fractional border
- confidence: sure

## Geometry remains eligible after workspace zoom hides its root
- where: src/react/focus/usePublishGeometry.ts:214 (usePublishGeometry)
- scenario: Give three `WorkspaceRoot`s fixed-viewport placed containers and zoom one of them. The workspace hides the other two with `display: none` without changing their store lifecycle or unmounting their containers. Even a forced refresh publishes their zero-sized roots and continues projecting their children at fixed strategy sizes. A directional lookup can pick one of those invisible children and then have the DOM focus handler reject the winner, instead of considering a visible alternative. The hidden subtrees should be marked unavailable to geometry readers while withheld.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: DOM concealment does not affect publication eligibility
- confidence: sure

## Placed focus geometry misses scroll on the shell itself
- where: src/react/focus/usePublishGeometry.ts:262 (usePublishGeometry)
- scenario: A Zone with the default `overflow: hidden` shell has fixed-viewport placed content extending below it. A browser scrolls the shell to reveal a focused descendant, or the host sets its `scrollTop`. With no external `scrollRef`, the root catches the scroll, but its measured border box stays put, `layout.scroll` stays zero, and the slot walk stops before counting the shell. The child rects remain at their old positions on refresh, so comparisons with peers in another root use the wrong coordinates.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: shell scroll is absent from both scroll paths
- confidence: sure

## A placed layout scope suppresses geometry for a preset it does not place
- where: src/react/focus/usePublishGeometry.ts:238 (usePublishGeometry)
- scenario: Nest a strategy-backed Zone in the JSX of a placed Zone, and give the nested Zone an explicit `parentId` pointing to a different store container without a mounted renderer. The preset permits the parent override and renders in normal CSS flow because its enclosing strategy has no placement for it. This hook sees the enclosing placed mode and then refuses to publish its children's rects because no one published an origin for the nested Zone. It should use its measured origin when parent placement does not apply.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enclosing layout mode is treated as proof of placement
- confidence: sure

`src/react/presets.tsx` is absent at the specified commit. The preset modules now live under `src/react/presets/`.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 5 findings, files read: 4 -->
