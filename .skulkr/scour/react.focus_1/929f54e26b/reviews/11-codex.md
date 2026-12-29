## Hiding a grid sibling can leave a newly available pane classified as unplaced
- where: src/react/focus/drawn-frame.ts:77 (describesChild)
- scenario: A one-slot grid draws A and leaves B unplaced. Call hideNode(A), then query the public useGeometrySource() result with isCurrent(B, store.truth) before the next React draw. B is now the grid's visible child, but hiding A leaves childOrder intact and B's own fields unchanged. The source still says the old exclusion was drawn from the current arrangement, allowing consumers such as withGeometry to use that exclusion when the tree reports B open.
- evidence: read
- severity: medium
- fix: src/react/focus/drawn-frame.ts
- size: function
- cause: exclusion freshness checks order identity but skips sibling lifecycle
- confidence: sure

## A focused pane can lose its caret when the whole focus root is temporarily detached
- where: src/react/focus/FocusProvider.tsx:282 (onOut)
- scenario: Focus a pane and move the mounted layout's host by removing it and appending it elsewhere on a later turn. On browsers that dispatch focusout on removal, the blurred element still belongs to the same focus root while detached. The microtask can classify it as visible and treat the DOM removal as explicit blur. Reattachment only runs onMount and, after the successful original presentation has cleared, that has no pending focus request to replay.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: scope membership used as a connectivity check during blur
- confidence: likely

## An animated visibility change can strand a focus request until the animation ends
- where: src/react/focus/css-visibility-events.ts:2 (CSS_VISIBILITY_EVENTS)
- scenario: A mounted pane starts hidden and an animation with a delay makes it visible at the beginning of a decorative pulse, with no size or DOM change at that point. Select the pane during the delay. Once the pulse starts the pane is eligible, but the watchers only refresh on animationend or animationcancel. With a repeating pulse, the focus request and tab stop can remain stranded indefinitely.
- evidence: read
- severity: medium
- fix: src/react/focus/css-visibility-events.ts
- size: line
- cause: animation start does not trigger visibility refresh
- confidence: likely

## Focus-dependent CSS can leave a hidden pane holding the only roving tab stop
- where: src/react/focus/FocusProvider.tsx:290 (onDocumentFocus)
- scenario: A layout has panes A and B. CSS gives A visibility:hidden whenever the focus root loses :focus-within, while B stays visible. Focus A from a control inside the root, then Tab to an outside button. The focusout and document focusin update caret tracking without recomputing the tab stop. Visibility changes without a DOM mutation or resize, so A keeps tabIndex 0 while B keeps -1. Shift+Tab cannot re-enter through B.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: leaving the focus scope does not refresh DOM eligibility
- confidence: sure

## Files read

src/react/focus/FocusBindingContext.ts
src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 4 findings, files read: 9 -->
