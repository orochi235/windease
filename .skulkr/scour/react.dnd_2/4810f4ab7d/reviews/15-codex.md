## A target reassigned into an inert slot keeps its stationary hover
- where: src/react/dnd/useDropTarget.ts:77 (useDropRegistration)
- scenario: Place a registered light-DOM target in a web component with two named slots, one under an inert wrapper. While the pointer hovers it, switch the target's slot attribute to the inert slot. No observed child list or inert attribute changes, so the accepted hover and preview stay on screen until the next drag sample. A fresh eligibility read already rejects the target through its new composed ancestry.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the observer misses slot assignment changes
- confidence: sure

## Marked grips inside a nested shadow root cannot reorder their wrapper
- where: src/react/dnd/useReorderSources.ts:56 (ownHandle)
- scenario: Put a custom element inside a child of a reorder: 'handle' zone and mark a grip inside its open shadow root with data-windease-handle. The pointer reaches the wrapper and the composed path reaches the grip, but wrapper.contains(handle) is false across the shadow boundary, so mouse and touch presses cannot start reordering. The same grip is invisible to the wrapper's querySelectorAll in bindHandlePolicy, so it also receives no claim styling.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: light-DOM ownership checks and grip discovery
- confidence: sure

## A spanning CSS grid item's insert seam disappears on later tracks
- where: src/react/dnd/useDropIntentTarget.ts:332 (cssGridTracks)
- scenario: In a two-column CSS grid, put A in the left column spanning two rows, B at the right of row one, and C at the right of row two. Drag into the left half of A on row two. A is filed only under its first row, so the active row offers an insert before C instead of before A. Even with stack or split enabled the whole-grid probe discards its insert result, so hitting A's leading insertion band does not help.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: track membership uses only the child's leading edge
- confidence: sure

## Nested splits lose their element preview
- where: src/react/dnd/useDropPreview.ts:104 (useDropPreview)
- scenario: Drag over the body of a nested stack that hands its split to an enclosing container, with splitPreview="element" on both containers. The enclosing host cannot find the stack's selected tab among its own direct placements. The stack itself is the target role, but returns NOTHING because element mode does not obtain an outcome. The drop can split the selected tab while neither host draws the promised half-pane shade.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: nested element previews require a layout-only outcome
- confidence: sure

## A wrapped stack reports tabs that it cannot activate
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Use floatingStrategy(stackStrategy) with A floating and B tiled, as in useStack.test.tsx, and render a button for each entry in model.tabs. A appears as a tab. Clicking it passes the child membership check and writes it as activeId in the inner config, but the inner stack only sees B and leaves B selected. The hook already excludes A when computing the active tab and band, so the advertised tabs and the selectable tabs disagree.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: returning the unfiltered tab list after resolving inner membership
- confidence: sure

## The stack model selects a tab on another page outside the layout scope
- where: src/react/dnd/useStack.ts:95 (useStack)
- scenario: Register pageStrategy(stackStrategy) in assigned mode with A assigned to page 0 and B to page 1. Show page 1 and render the stack's tab model in a toolbar outside the container's LayoutContext. With no scoped placements, the hook invokes the inner stack directly on both children and reports A by default. The actual pager first filters to page 1, so the pane on screen is B. The same disagreement occurs in scope on an empty page, when the lack of a placed tab triggers the fallback.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fallback bypasses the outer strategy's page selection
- confidence: sure

## The split handoff treats a floating pane in a wrapped stack as its selected body
- where: src/react/dnd/useDropIntentTarget.ts:516 (useDropIntentTarget)
- scenario: Wrap a stack in floatingStrategy and put a floating child over part of the stack's tab band. Drag over that child where the enclosing container offers a split. The stack's cedes callback tests every drawn child, including the floating child, and lets the ancestor take the drop. The documented handoff is over the shown stack pane, so the stack should retain the offer over this part of its tab band. The same check uses every placed child when reading base geometry during a preview.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: handoff ignores the inner stack's child selection
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
