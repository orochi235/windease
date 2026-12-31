## Ancestry changes are missed when the same ancestors are reordered
- where: src/react/focus/ancestry-watch.ts:35 (watchAncestry)
- scenario: A host rearranges a pane's chain from A > B > pane to B > A > pane in one synchronous DOM update. The removal observer fires, but sync compares unordered membership and skips the move callback, leaving consumers with stale ancestor-dependent measurements or ownership.
- evidence: read
- severity: low
- fix: src/react/focus/ancestry-watch.ts
- size: function
- cause: unordered ancestry comparison
- confidence: sure

## A foreign pane can become the DOM focus target for a same-ID local pane
- where: src/react/focus/domFocusAdapter.ts:188 (visibleFocusWrapper), src/react/focus/domFocusAdapter.ts:217 (focusOwner)
- scenario: Nest a second store's Provider and Panel inside the outer FocusProvider without adding an inner FocusProvider, as in the foreign-pane geometry test variant. Both stores use pane ID b. Render the foreign b first, then select b in the outer store. Wrapper lookup can focus the foreign panel. Tabbing into the foreign panel independently can also set the outer store's selection to b. Both focus paths should respect the renderer ownership that geometry already checks.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: focus lookup ignores renderer ownership
- confidence: sure

## A focus handler's redirect can be undone by queued presentation
- where: src/react/focus/FocusProvider.tsx:338 (FocusProvider)
- scenario: An application calls store.focusNode(b), then the wrapper's onFocus handler moves the caret to a search input outside the layout. The document listener clears the pending presentation when search receives focus, but the subscriber assigns a new request after adapter.present returns. The next presentation effect focuses b again, even when the application deliberately redirected only the first focus.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: pending request assigned after synchronous focus events
- confidence: sure

## A layout moved into an iframe loses its outside-focus listeners
- where: src/react/focus/FocusProvider.tsx:272 (bindHome)
- scenario: A same-origin pop-out moves a mounted layout's DOM host into an iframe. Rebinding removes the previous document listeners but skips adding them to the iframe document because it now equals el.ownerDocument. Clicking a nonfocusable surface outside the layout in the iframe no longer cancels pending presentation, so a late-mounted pane can take focus after that click.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: rebinding assumes the current document already has listeners
- confidence: sure

## Hiding a mounted focused wrapper can be mistaken for an explicit blur
- where: src/react/focus/FocusProvider.tsx:246 (onOut)
- scenario: Focus a pane and temporarily set display:none on a surrounding section without changing the store. When the browser fires focusout to the body or null, the wrapper remains inside the provider. The microtask marks the blur explicit and clears caret ownership. Showing the section again leaves the caret on the body even though refreshVisible is meant to restore focus to the still-selected pane once it is visible.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focusout classifies connected hidden wrappers as explicitly blurred
- confidence: likely

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 5 findings, files read: 5 -->
