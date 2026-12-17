## Element-mode split previews disappear when the split targets a nested pane
- where: src/react/dnd/useDropPreview.ts:104 (useDropPreview)
- scenario: Register a custom drop resolver on a placed outer container that splits onto a grandchild, as in the nested split setup in useDropPreview.test.tsx, and use splitPreview="element" on the outer and inner containers. The outer container has no placement for the grandchild to shade. The inner container has that placement, but element mode never reads an outcome and the target-role guard returns NOTHING. The accepted split should shade the grandchild's prospective half.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element shading gated on a layout trial
- confidence: sure

## A target stays skipped under a still pointer when its inert ancestor is re-enabled
- where: src/react/dnd/useDropTarget.ts:77 (useDropRegistration)
- scenario: Hover an inner registered target inside an accepting outer target. During the drag, an imperative UI toggle adds inert to a wrapper around the inner target only. The observer refreshes the hover to the outer target and disconnects from the inner target. Remove inert while the pointer stays still and without a React render. The eligible inner target should win again, but nothing observes the removal and the outer offer stays on screen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eligibility observation follows only the winning hover
- confidence: sure

## Handle-only reordering ignores presses on shadow content inside a marked handle
- where: src/react/dnd/useReorderSources.ts:56 (ownHandle)
- scenario: A reorder="handle" child wrapper contains a custom element marked data-windease-handle. The custom element renders a span in its open shadow root. Press and drag on that span. pressElement supplies the span and insideGrip reaches the wrapper through the composed tree, but ownHandle uses closest on the span, which stops at the shadow boundary and misses the marked host. A press on the grip's rendered content should start the same reorder as a press on its host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handle discovery uses light-DOM ancestry
- confidence: sure

## An RTL flow grid puts trailing blank space before the first child when it has one column
- where: src/react/dnd/useDropIntentTarget.ts:406 (flowDropIntent)
- scenario: Use a flow Zone with direction: rtl, grid-auto-flow: column, two explicit rows, and one 80px column in a 220px-wide box. Put two panes in that right-aligned column. Drag an arriving pane into the blank area to its left. The grid advances from right to left, so that area is after the last column. With only one track, backwards falls through to the flex-wrap test and the resolver returns the seam before the first pane instead of after the last.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-track fallback ignores grid cross-axis direction
- confidence: sure

## A floating pane over the tab band makes a composite stack yield to an ancestor split
- where: src/react/dnd/useDropIntentTarget.ts:514 (useDropIntentTarget cedes callback)
- scenario: Nest floatingStrategy(stackStrategy) inside a split-enabled outer container, and let a free-floating child cover part of the inner stack's header. Hover a dragged pane over the floating child in that part of the header, where the outer target proposes a split. The cedes callback tests every child rect and hands off to the ancestor even though the pointer never reached the inner stack's shown body. The same test uses every base placement during a preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handoff treats wrapper-owned panes as stack body
- confidence: sure

## A paged stack gives an out-of-layout tab strip the selection from the wrong page
- where: src/react/dnd/useStack.ts:86 (useStack readFallback)
- scenario: Use the registered pageStrategy(stackStrategy) in assigned mode with visible child A on page 0 and B on page 1. Render useStack in an external tab strip and switch to page 1. The actual stack shows B, but the hook unwraps to the inner options and calls the bare stack strategy with both children and no page state. The hook keeps reporting A selected, including when the page change leaves that fallback snapshot unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback drops the pager's item projection and state
- confidence: sure

## Activating a tab in a paged stack writes to the wrong config level
- where: src/react/dnd/useStack.ts:115 (useStack activate)
- scenario: Register pageStrategy(stackStrategy), put two tabs on page 0, and click the second tab in a useStack consumer. The hook knows how to unwrap the registered page strategy during its read, but activate delegates to setActiveChild. Its effectiveStack lookup omits the explicit strategy argument required to unwrap a pager, so it writes outer config.activeId. The pager reads inner.activeId and continues showing the first tab.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/focus/strategy-visibility.ts
- size: function
- cause: selection reads unwrap a pager but selection writes do not
- confidence: sure

## Activating a floating child through the tab model can switch to an unrelated tab
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Extend the floating-stack fixture in useStack.test.tsx to have tiled tabs A and B, with B selected, and a third visible floating child C. Render buttons from tabs as in the stack guide. C is returned as a tab even though bodyTabs excludes it. Clicking C sets inner.activeId to C. The stack cannot show C as its body and falls back to A, unexpectedly switching the selected tab from B to A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab enumeration and activation use a broader set than the stack body
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
