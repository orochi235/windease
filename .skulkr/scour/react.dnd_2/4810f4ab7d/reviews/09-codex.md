## A stack tab model outside the layout scope ignores a wrapped stack's selection
- where: src/react/dnd/useStack.ts:74 (readFallback)
- scenario: Wrap a stack in floatingStrategy and configure the inner stack with activeId B in config.inner. Render the documented useStack tab strip beside the stack body. The body shows B, but the tab model reads the outer config and marks first tab A active. Clicking B through the model still writes the inner config, so the active indicator stays on A.
- evidence: read
- severity: medium
- size: function
- cause: fallback reads the wrapper's options
- confidence: sure

## A spanning CSS grid pane loses its stack and split bands over an empty track
- where: src/react/dnd/useDropIntentTarget.ts:416 (flowDropIntent)
- scenario: In a two-column CSS grid, give pane A grid-row: span 2 and place the other pane only in the first row. With stackOnDrop enabled, move a dragged item over the center band on the second-row portion of A. Computed tracks assign A only to the first row. The second row returns an insert before the full-rectangle hit test runs, although the pointer is over A.
- evidence: read
- severity: medium
- size: function
- cause: empty-track insertion precedes pane hit-testing
- confidence: sure

## A horizontal strip inside a paged strategy resolves drops on the vertical axis
- where: src/react/dnd/useDropIntentTarget.ts:651 (useDropIntentTarget)
- scenario: Use pageStrategy(stripStrategy) with its documented nested inner config and show two side-by-side panes on the page. Move over the left and right sides of those panes at the same height. Both points get the same insertion seam because the resolver sees the outer strategy name and falls back to y. With splitOnDrop enabled it also carves the bands along the wrong axes.
- evidence: read
- severity: medium
- size: function
- cause: axis inference only sees the outer strategy
- confidence: sure

## Enabling stackOnDrop leaves the existing insert preview armed until release
- where: src/react/dnd/useDropIntentTarget.ts:710 (useDropIntentTarget)
- scenario: Hover over the middle of a pane with stackOnDrop false. Toggle that React prop to true using a keyboard shortcut while the pointer is stationary. The registration still compares equal, so the insert preview remains visible. Releasing without moving resamples the point and stacks the panes instead.
- evidence: read
- severity: medium
- size: function
- cause: committed resolver settings are missing from registration invalidation
- confidence: sure

## Reorder starts from an input inside an open shadow root
- where: src/react/dnd/useReorderSources.ts:230 (useReorderSources)
- scenario: Put a web component with a shadow-root input inside a pane under reorder: true. Drag across its text to select it. The wrapper receives the shadow host as the retargeted event target, so the editable check misses the input. Once the selection gesture passes the threshold, the pane starts dragging and the selection is cleared.
- evidence: read
- severity: medium
- size: function
- cause: grip exclusions use the retargeted element
- confidence: sure

## Locked whole-pane hold sources still suppress selection and callouts
- where: src/react/dnd/useReorderSources.ts:290 (useReorderSources)
- scenario: Set reorder: true and touchScroll: 'hold' on a reader pane's parent, then set lock.move on the pane. Long-press text or a link inside it. The lock blocks the hold gesture, but the wrapper still carries the hold attribute that applies user-select: none and -webkit-touch-callout: none to the pane.
- evidence: read
- severity: medium
- size: line
- cause: hold styling ignores drag eligibility
- confidence: sure

## A floating pane can appear selected in the wrapped stack's tab model
- where: src/react/dnd/useStack.ts:70 (useStack)
- scenario: Render a tab strip in the layout overlay of floatingStrategy(stackStrategy). A comes first in childOrder and has placement.floating set, and B and C are regular tabs with B active. Layout places both A and B, so useStack marks A active because its placement is first in tab order. The inner stack actually shows B.
- evidence: read
- severity: medium
- size: function
- cause: any placed child is treated as the stack body
- confidence: sure

## Making a registered element inert leaves its stationary hover visible
- where: src/react/dnd/useDropTarget.ts:71 (useDropRegistration)
- scenario: While an accepted drag hovers over a custom useDropTarget element, open a React modal that makes the target's surrounding region inert. Keep the pointer still and keep the same ref element and callbacks. The hook skips the refresh, leaving the accepted hover published even though the live element reader now returns null and a release at that point cannot drop there.
- evidence: read
- severity: low
- size: function
- cause: registration refresh compares element identity instead of target eligibility
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
