## A boxless focus root misses reattachment into an existing shadow tree
- where: src/react/focus/ancestry-watch.ts:45 (watchAncestry)
- scenario: Mount a FocusProvider in a portal target, detach the target long enough for the watcher to settle, then append it to an already connected open shadow root. The provider wrapper uses display: contents and has no size to change. The document observer cannot see insertion inside the shadow root and the resize observer on the wrapper cannot signal arrival. The watcher stays detached and the provider misses rebinding its shadow-home listeners and visibility observers until another refresh happens to resync it.
- evidence: read
- severity: medium
- size: function
- cause: shadow arrival detection relies on a box resize
- confidence: sure

## Duplicate pane IDs let a nested store receive another store’s DOM focus
- where: src/react/focus/domFocusAdapter.ts:188 (visibleFocusWrapper)
- scenario: Render a Panel named b from a nested Provider without its own FocusProvider before the outer store’s Panel b. This is the same provider configuration covered by the foreign-store flow geometry test. When outer store focus selects b, the first visible matching wrapper belongs to the nested store, so the outer focus adapter puts the caret in the wrong panel. Conversely, focus entering the nested panel is attributed to outer b by focusOwner. Renderer store ownership is already available for both lookups.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: DOM focus lookup and attribution ignore renderer ownership
- confidence: sure

## Geometry ownership can depend on an unrelated store’s renderer
- where: src/react/focus/geometry-owner.ts:48 (createGeometryOwner)
- scenario: Put a nested Provider with its own store and a Zone inside a visible outer Zone. If that outer Zone loses geometry ownership to another rendering of its node, the inner Zone’s geometry publication fails the enclosing-owner check, even though its own store has only one visible rendering. With equal zone IDs the caller goes further and reuses the outer owner, mixing the two stores’ child shares. The inner store needs to publish geometry independently of an enclosing renderer registered to another store.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: inherited geometry owner crosses store boundaries
- confidence: sure

## An unregistered shadow pane can miss a pending focus request when it mounts
- where: src/react/focus/FocusProvider.tsx:462 (observeVisibility)
- scenario: Use the raw focus wrapper pattern exercised by the nested-shadow portal test, with a focusable div carrying data-node and tabIndex portaled into an already attached open shadow root under the provider. Select that node while the portal child is absent, let the pending attempt settle, then mount the div through local React state. The raw wrapper does not call observeScope, and the provider’s subtree observer cannot see inside the shadow root. No wrapper mount or mutation callback retries presentation, so the caret stays where it was until an unrelated refresh.
- evidence: read
- severity: low
- size: design
- cause: focus lookup traverses shadow trees outside the observation set
- confidence: sure

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts
<!-- done: 4 findings, files read: 5 -->
