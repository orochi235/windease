## Keyboard reveal can move focus long after the reveal finished
- where: src/react/RevealHandle.tsx:212 (revealAndFocus)
- scenario: Keyboard-reveal a workspace root containing an assigned pager whose current page is empty and whose other page contains a lifecycle-visible focusable panel. The root fallback receives DOM focus, but the search finds no displayed pane and the capability check still counts the other page's panel. The document listeners, observer, and subscription stay attached indefinitely while the workspace is idle. A later programmatic page change can focus the panel as a side effect of the old reveal.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx
- size: function
- cause: retry termination ignores the layout projection
- confidence: sure

## Workspace reveal accepts a gesture against a replaced neighboring root
- where: src/react/Workspace.tsx:740 (Workspace)
- scenario: Start a pointer reveal for hidden root A along visible root B. Replace B in a store transaction with a visible root using the same ID, then release before React commits the new layout. The resize dispatch path compares both live endpoint identities, but the reveal predicate only matches the seam and IDs. RevealHandle checks A's lifecycle alone, so the old press can reveal A against the replacement.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx
- size: function
- cause: reveal validation omits neighboring endpoint identity
- confidence: sure

## A neighboring page bar can remove a resize handle's entire pointer area
- where: src/react/affordances.tsx:160 (clipPageBarHit)
- scenario: Two side-by-side paged regions emit affordances at the same depth. A resize handle in the first region sits near the common border within the second region's page-bar height. When only the padded edge of the handle intersects the neighboring bar horizontally, clipping still removes the hit area across its entire width. The visible resize handle in the first region can become inert even though the bar never covers it.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: page-bar clipping treats partial horizontal overlap as full coverage
- confidence: sure

## Click affordances ignore the explicit paint layer used by other handles
- where: src/react/affordances.tsx:624 (ClickAffordance)
- scenario: A registered strategy emits a click control with geometry at depth 0 and paintDepth 10 so it sits above a pane at depth 1. The click button is painted at depth 0 and the pane intercepts pointer clicks. The same explicit layer is honored by the default drag and reveal handles.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: line
- cause: click-specific styling drops paintDepth
- confidence: sure

## A stylesheet change can leave the only pane tab stop on a hidden element
- where: src/react/focus/FocusProvider.tsx:422 (FocusProvider)
- scenario: Put two panes in a fixed-size placed container and focus the first. Enable a host stylesheet that applies visibility:hidden to that pane without changing any elements in the focus subtree or the viewport dimensions. The provider's mutation observer only watches the subtree, its ancestors' attributes, and registered shadow scopes. Placed geometry also has no size change to report. The hidden pane keeps the selected tab index and the visible pane stays at -1 until another update recomputes entryId.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: tab entry invalidation misses stylesheet changes
- confidence: likely

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 5 findings, files read: 9 -->
