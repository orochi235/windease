## Scroll inside a placed container moves the descendant rects but leaves the scrolled pane's own rect behind
- where: src/react/focus/usePublishGeometry.ts:237 (usePublishGeometry)
- scenario: Put a container Panel and a focusable leaf Panel inside a positioned overflow wrapper within a placed Zone, using the nested-scroll geometry fixture's DOM arrangement. Scroll the wrapper down 40px. The inner publisher applies the 40px displacement to its children, while the outer publisher still reports both Panels at their original slots. Directional navigation scores the leaf Panel 40px below its visible position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intervening scroll is applied only when composing the pane's descendants
- confidence: sure

## Window resize leaves nested fixed-viewport geometry stale when the outer slots stay put
- where: src/react/focus/usePublishGeometry.ts:82 (usePublishGeometry)
- scenario: Render a fixed-viewport nested Container inside a placed panel's chrome. At a CSS breakpoint, change the chrome's inset above that Container from 8px to 32px, keeping the outer viewport, strategy slot, and inner viewport sizes fixed. The resize listener republishes only the root. The nested publisher's origin subscription still sees the same parent slot, so useGeometrySource continues to report the old child positions until an explicit registry refresh or a later render. Its child rects should reflect the new inset after the resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: window resize refreshes only the root publisher
- confidence: sure

## Scroll events inside a shadow root leave placed geometry at its old position
- where: src/react/focus/usePublishGeometry.ts:109 (usePublishGeometry)
- scenario: Mount a React layout inside a web component's shadow root with an ordinary overflow wrapper around a root Container. Scroll the wrapper without changing the Container's size. The wrapper's scroll event stays inside the shadow root, so the Window capture listener never runs and a consumer of useGeometrySource still gets the pre-scroll positions until another refresh. The rects should move with the scrolled content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll observation assumes every event reaches Window
- confidence: sure

## A left-side scrollbar is omitted from the placed geometry origin
- where: src/react/focus/usePublishGeometry.ts:214 (usePublishGeometry)
- scenario: Give a placed Container an RTL style and a native vertical scrollbar on the left. At the initial scroll position, the absolute pane at layout x=0 starts inside the left scrollbar, but the published origin adds only the CSS border width to the border-box origin. Focus geometry places the pane a scrollbar-width too far left even before the user scrolls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: border width substitutes for the scrollport inset
- confidence: likely

`src/react/presets.tsx` is absent from the frozen commit.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 4 findings, files read: 4 -->
