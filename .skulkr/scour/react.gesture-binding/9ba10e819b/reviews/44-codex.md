## Revealing a pane with no focusable descendants leaves a focus retry installed
- where: src/react/RevealHandle.tsx:125 (revealAndFocus)
- scenario: Use Enter to reveal a workspace root containing only nonfocusable panes. The fallback root receives DOM focus, but revealedFocusTarget returns undefined and the retry remains registered on the store and document. If the workspace stays mounted and focus stays on that fallback, every subsequent document child-list change and store publication retries a focus transfer that was already complete. Revealing a nonfocusable strip pane also leaves the retry installed, even when the store already knows the subtree has no focus capability.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retry has no completion path for a subtree without a focus target
- confidence: sure

## A close control can raise a replacement window created by its listener
- where: src/react/affordances.tsx:348 (dispatchAtTrack)
- scenario: In a desktop with raise: 'click', handle node.closeRequested by unregistering the original window and registering its replacement at a lower index under the same ID and parent. The listener runs before dispatch invokes onDispatched. The post-dispatch raise resolves the old control's child ID against the replacement and changes its order even though the replacement was never pressed.
- evidence: read
- severity: low
- fix: src/react/affordance-hit.ts
- size: function
- cause: post-dispatch raise does not validate the pressed node's identity
- confidence: sure

## Flow panes placed through an open shadow root disappear from keyboard navigation
- where: src/react/focus/useFlowGeometry.ts:96 (useFlowGeometry)
- scenario: A flow Zone hosts an open shadow root and portals its Panel children directly into that root. CSS lays out the panels and FocusProvider can find their wrappers through its open-shadow traversal. The flow geometry pass searches only light-DOM descendants, so those panels never get measured rectangles and cannot be reached by arrows or F6.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow measurement searches a different DOM tree from focus presentation
- confidence: sure

## Changing workspace padding can leave the zoomed root too small
- where: src/react/Workspace.tsx:574 (Workspace)
- scenario: Zoom a root in a content-box workspace with an explicit width and height. A host toggles a CSS class on an ancestor that adds padding to the workspace without re-rendering React. The workspace content box and the zoomed root's explicitly sized border box stay unchanged, so the resize observer has no changed box to report. The root keeps its old inline width and height even though the padding box it should fill is larger.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zoom frame depends on padding-box dimensions but observes the workspace content box
- confidence: sure

## A visibility change in an intermediate shadow root can strand the layout's tab stop
- where: src/react/focus/FocusProvider.tsx:135 (observeScope)
- scenario: Render the focused pane inside two nested open shadow roots, as supported by the binding. Outside React, set inert on a wrapper in the outer shadow root around the inner host. If no pane wrapper lives directly in the outer shadow root, only the inner root was registered. The visibility observer misses the inert change and leaves tabIndex 0 on the now-inert pane, with the visible sibling still at -1 until another update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadow observation registers the wrapper's immediate root only
- confidence: sure

## Workspace's custom seam dispatcher drops the completion callback
- where: src/react/Workspace.tsx:583 (Workspace dispatch)
- scenario: Supply a function-form affordances renderer shared with Container. Pass a fifth dispatch argument to update the renderer when the accepted drag has been applied. The Container dispatcher calls it with the live affordance, while Workspace accepts the same call and resizes the root without invoking the callback.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: design
- cause: Workspace exposes the Container dispatch signature but ignores its completion argument
- confidence: sure

## Keyboard reveal misses delayed presentation in a sibling shadow root
- where: src/react/RevealHandle.tsx:174 (revealAndFocus)
- scenario: A workspace reveal button lives in the workspace's light DOM. The revealed root's focusable panel has its chrome portaled into an open shadow root inside that workspace root. The panel is already visible in the store, but its wrapper mounts later when a lazy React subtree resolves. The retry sees the workspace root and focuses it as fallback. The delayed insertion is inside a shadow root outside the reveal button's ancestor chain, so it triggers neither the registered mutation observer nor a store update, and focus never reaches the pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus retry observes the button's trees while target lookup crosses additional shadow roots
- confidence: sure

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

<!-- done: 7 findings, files read: 9 -->
