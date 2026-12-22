## Flow geometry misses position-only CSS transitions and animations
- where: src/react/focus/useFlowGeometry.ts:178 (observeFlow)
- scenario: A `<Container>` in flow mode renders a pane whose class starts a translate transition. The mutation and React effects can measure the starting position, and translation never changes the observed box size. The flow observer has no completion listener, so `rectOf` can keep the starting position after the pane settles. The placed observer handles these completion events.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing motion completion observation
- confidence: sure

## Flow geometry overlooks CSS visibility controlled by custom attributes
- where: src/react/focus/useFlowGeometry.ts:250 (observeFlow)
- scenario: A flow drawer uses the same `data-state="closed"` and `visibility: hidden` pattern exercised for placed geometry in `Container.root-origin.test.tsx`. An imperative attribute change leaves the pane's dimensions intact, and the mutation filter ignores it. The published pane rect survives the hide until an unrelated refresh.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: incomplete mutation attribute filter
- confidence: sure

## Flow geometry loses panes wrapped in an ordinary layout element
- where: src/react/focus/useFlowGeometry.ts:30 (flowPaneElements)
- scenario: A flow `<Zone>` contains a plain `<div>` used as a flex row, with `<Panel>` children inside it. The presets inherit the zone as their store parent through React context. The initial DOM query rejects the panels because their immediate DOM parent has no container marker, and the composed walk finds them but only accepts them after crossing a shadow root or assigned slot. Thus visible panels have no geometry for directional focus, even after a refresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child discovery depends on incidental DOM ancestry
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts

<!-- done: 3 findings, files read: 4 -->
