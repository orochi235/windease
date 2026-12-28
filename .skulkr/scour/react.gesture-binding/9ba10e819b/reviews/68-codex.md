## Reveal drag uses the scale from pointerdown after the surface zooms
- where: src/react/RevealHandle.tsx:110 (RevealHandle)
- scenario: Start dragging a reveal handle inside a fitted container, then resize its frame so the fit scale doubles before moving again. The handle credits subsequent screen travel at the old scale, so it can arm and open the pane before the pointer has traveled the required layout distance. The ordinary resize handle takes a fresh element frame on each move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element frame captured once per press
- confidence: sure

## An undrawn sticky pane clips a visible container's seam
- where: src/react/container/store.tsx:574 (StoreContainer)
- scenario: Render a sticky grid through a chrome map that omits the kind used by the frozen heading, while drawing the other cells and enabling affordances. Scroll a track seam through the heading's nominal position. The full layout placements are passed to the affordance layer, which clips the seam against the omitted heading even though no element covers it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clipping uses placements for omitted chrome
- confidence: sure

## A scroller ref attached after child layout effects can leave the container without a layout
- where: src/react/container-layout/binding.ts:47 (useElementBinding)
- scenario: Mount a Container with a pre-populated store and an object scrollRef pointing to its enclosing div, as in the Playground story. The Container's layout effects run before the enclosing div's ref attaches. The null path starts no observer, and attaching the ref does not schedule another render. Until an unrelated render occurs, the viewport and scroll observers stay unbound. Without an explicit viewport, there is no placed layout.
- evidence: read
- severity: medium
- fix: src/react/container/props.ts
- size: design
- cause: object-ref attachment has no notification path from null
- confidence: sure

## The placed split preview has no draw slot for overlay-rendered panes
- where: src/react/container/store.tsx:480 (StoreContainer)
- scenario: Draw a strip's panes through the overlay callback with no chrome map, use a custom dropIntent to explicitly return a split onto one of those panes, and set splitPreview="element". The placed branch computes the preview style and target ID, but the shade is emitted only from the per-pane loop. With no chrome there is no target ID in that loop, so the promised split shade never appears. The flow branch explicitly draws the shade even when its target has no chrome slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shade rendering depends on a built-in pane slot
- confidence: likely

## Built-in split and stack hit-testing ignores panes drawn by an overlay
- where: src/react/container/store.tsx:189 (StoreContainer)
- scenario: Render placed panes from the live overlay layout without a chrome prop, marking each drawn pane with its data-node ID. Enable stackOnDrop or splitOnDrop and drag over a pane. The placed hit-test finds the DOM node but projects it through readRenderedBaseLayout, whose placements are empty because chromeChildren is empty. With no pane rect to hit, the default resolver cannot offer the stack or split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: base-layout hit testing assumes all panes come from chrome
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

<!-- done: 5 findings, files read: 14 -->
