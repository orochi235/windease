## CSS flow discards the front pane's structural insertion band
- where: src/react/dnd/useDropIntentTarget.ts:996 (flowDropResolver)
- scenario: Enable stackOnDrop on a horizontal flex row with children A then B. Give A a higher z-index and translate the narrower B partly underneath A. For example, let A occupy x=100–200 and B x=100–140. At x=110 the top pane is A and its left insertion band resolves to before A. The resolver discards that insert and the row midpoint scan chooses before B, even though the pointer is on A's left edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frontmost hit retains stack and split answers but drops band inserts
- confidence: sure

## CSS-hidden boxless chrome drops its visible descendants from hit-testing
- where: src/react/dnd/useDropIntentTarget.ts:449 (drawnNodes)
- scenario: In a CSS flow container, style a pane as display: contents and visibility: hidden, then give its child card visibility: visible. The card still paints and occupies its flex or grid slot, but the resolver omits the entire pane before looking at its rendered children. Hovering the card cannot stack or split onto it and insertion ignores its slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited visibility is treated as a subtree-wide exclusion
- confidence: sure

## A nested split registered with useDropTarget can mix preview modes
- where: src/react/dnd/useDropPreview.ts:122 (previewState)
- scenario: A Container with splitPreview="none" has a useDropTarget registration for the same id whose getDropIntent returns a split onto a nested pane. That intent carries no mode. The hovered container suppresses its preview, but a descendant on the route with the default layout mode consumes the trial, relayouts, and can draw a shade. The preview setting of the resolving container is supposed to apply to the entire split.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: each host independently defaults an unmarked split
- confidence: sure

## Updating an existing style element leaves grip touch styling stale
- where: src/react/dnd/useReorderSources.ts:403 (bindGripDisplay)
- scenario: An app updates the text of an existing style element in document.head to change a marked grip from inline to block. The binder originally marked it inline and its important display rule still forces inline-block. The grip observes head without subtree or character-data observation and the shared tree observer watches attributes only. The grip stays inline-block until some unrelated refresh, instead of taking its new display.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stylesheet text changes do not invalidate grip display
- confidence: sure

## Grip display does not refresh when a relational selector matches deeper sibling content
- where: src/react/dnd/useReorderSources.ts:298 (watchTreeDisplay)
- scenario: A reorder row has a handle and a separate status section containing a toggle. CSS uses .row:has(.status [aria-expanded="true"]) [data-windease-handle] to make the handle block when expanded. Activate the already-focused toggle with Enter. The attribute mutation is delivered, but the immediate parent is the unwatched status section, so the watcher skips it. The grip's inline-block override remains after the selector should change its display.
- evidence: read
- severity: low
- fix:
- size: function
- cause: external style invalidation checks only the mutated node's immediate parent
- confidence: sure

## External stack strips project a different layout when the strategy reads hidden children
- where: src/react/dnd/useStack.ts:108 (useStack)
- scenario: Register a custom stack strategy whose default tab is the visible successor of a hidden slot, or the first tab if there are no hidden slots. Mount it with children A, B and C, with B hidden and no explicit selection. The hosted strategy receives B's hidden slot and selects C. An external useStack strip projects the same strategy with visible children only, so it selects A and highlights a different tab than the hosted body shows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: visibility prefilter drops the row adapter's hidden input
- confidence: sure

## Files read
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
<!-- done: 6 findings, files read: 5 -->
