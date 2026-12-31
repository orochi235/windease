## A second visible rendering of a pane loses wrapper keyboard commands
- where: src/react/focus/domFocusAdapter.ts:345 (focusWrapperId)
- scenario: Render the same container in two views under one FocusProvider. Click the pane wrapper in the second view, then press Home, End or an arrow. The second wrapper can own DOM focus and be the roving stop, but focusWrapperId only recognizes the first wrapper returned for the ID, so the key handler treats the second wrapper as pane content and skips the command.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: wrapper identity checked against the first matching copy
- confidence: sure

## Fallback slot content is walked twice at each nested slot
- where: src/react/focus/pane-tree.ts:18 (walkPaneTree)
- scenario: Render a pane through an open-shadow slot whose fallback is a div containing another slot and repeat that pattern for nested fallback sections. With no assigned nodes, assignedElements({ flatten: true }) returns the fallback div. The first pass walks that div, and the undrawn-children pass walks the same div again because it has no assignedSlot. Nested fallback sections double the repeated work at each level, including visibility and measurement work on pane markers.
- evidence: read
- severity: low
- fix: src/react/focus/pane-tree.ts
- size: function
- cause: flattened fallback mistaken for assigned content
- confidence: sure

## Blurring an editor can lose the active modal in a sibling shadow tree
- where: src/react/focus/domFocusAdapter.ts:231 (nativeModalFor)
- scenario: Put the layout under FocusProvider and open a native modal in an open shadow component beside the provider. While the modal editor holds focus, its composed ancestry identifies the modal. Blur the editor while the dialog remains open, then cause a focus refresh. The document query and the provider's subtree search both miss the sibling shadow tree, so the provider treats its blocked panes as eligible and can give one the roving tab stop again. A still-open modal that was already discovered should continue to exclude those panes.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: remembered modal ignored when discovery returns no candidates
- confidence: sure

## A sibling's size change can leave a superseded rectangle marked current
- where: src/react/focus/drawn-frame.ts:179 (describesChild)
- scenario: In a laid-out strip with fixed-width pane A followed by B, patch A's placement width and read the geometry source against the new view before React redraws. B's position changes with A's width, but B's record and the relative order are unchanged, so isCurrent(B, view) accepts B's old x coordinate. Directional navigation can consequently score B against other panes using an arrangement that the view no longer describes.
- evidence: read
- severity: medium
- fix: src/react/focus/drawn-frame.ts
- size: design
- cause: drawn-pane currency ignores sibling layout inputs
- confidence: sure

## A boxless copy can replace another copy's measured rectangle
- where: src/react/focus/geometry-records.ts:103 (select)
- scenario: Draw the same container twice. One view draws a focusable group in a normal box, while the preferred view renders the group with display: contents around a visible nonfocusable child pane. The preferred view's boxless record has drawn=true and no rect. It ties the measured record on score and then wins on owner preference. The geometry source loses the group's rectangle even though the other view still draws and measures it, so the group can disappear from navigation.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-records.ts
- size: function
- cause: boxless draws and measured rectangles receive the same selection score
- confidence: likely

## A tabindex selector can change pane visibility without invalidating focus
- where: src/react/focus/focus-style-watch.ts:40 (watchDocument)
- scenario: A custom registered pane uses a stylesheet rule such as [data-node]:not([tabindex]) { visibility: hidden } while its editor sets tabindex when it becomes ready. Adding the attribute makes the pane visible without resizing it or dispatching a focus event. The shared watcher discards this attribute change, so a model focus request waiting for the pane to become visible is left pending until another observed event.
- evidence: read
- severity: low
- fix: src/react/focus/focus-style-watch.ts
- size: design
- cause: every pane tabindex mutation is treated as library feedback
- confidence: sure

## Files read

src/react/focus/FocusBindingContext.ts
src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/focus-style-watch.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/geometry-records.ts
src/react/focus/geometry-watch.ts
src/react/focus/pane-scopes.ts
src/react/focus/pane-tree.ts

<!-- done: 6 findings, files read: 13 -->
