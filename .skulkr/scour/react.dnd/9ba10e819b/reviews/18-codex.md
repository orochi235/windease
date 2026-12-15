## Escape lets a held drag turn into a click after two seconds
- where: src/react/dnd/pointerDrag.ts:72 (consumeReleaseClick)
- scenario: Start a mouse drag on a grip with a click action, press Escape, keep the primary button down for more than two seconds, then release on the original grip. The canceled drag has already removed its click guard when the release arrives, so the browser can deliver the click and activate the grip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suppression expires before the matching release
- confidence: likely

## Wrapped flex drops can mistake one row for two
- where: src/react/dnd/useDropIntentTarget.ts:187 (flowDropIntent)
- scenario: A wrapping horizontal flex container has a 100px-high line with two 30px panes, the left pane aligned to the top and the right pane aligned to the bottom. Their cross-axis bounds are disjoint, so the resolver builds two tracks. A drop near the upper-right corner is inserted between the panes because the selected track contains only the left pane. That point is past both midpoints on the same flex line and should insert after both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flex lines inferred solely from cross-axis overlap
- confidence: sure

## Custom split intents reverse sides under reflection
- where: src/react/dnd/useDropIntentTarget.ts:431 (useDropIntentTarget)
- scenario: Render a split-enabled container under scaleY(-1) and supply the README's custom resolver pattern using resolveDropIntent on the measured screen rects. Dropping on the visible top cross-axis band returns edge start, which the store draws and commits on the visible bottom. The built-in path converts that screen edge back to the layout edge, but the custom path returns before this conversion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom resolver bypasses edge conversion
- confidence: sure

## A child replacing its own drop element leaves the target bound to detached DOM
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A host calls useDropTarget with an object ref passed down to a child. The child uses local state to replace its div with a section during editing. React updates the shared ref but the host's layout effect does not run because it did not render. The controller still measures the detached div, and the live section cannot receive drops until the host renders again.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: registration reconciles only when the hook owner commits
- confidence: sure

## An enclosing container's preview can erase a nested stack's active tab
- where: src/react/dnd/useStack.ts:64 (useStack)
- scenario: Render a stack's tab controls in its chrome outside the stack's own LayoutScope, where useStack normally falls back to its store config. While dragging an unrelated pane into the outer container, its preview publishes a placement and previewSourceId. The nested stack's tabs have no placements in that outer scope, so useStack returns undefined for activeId even though the stack still shows its configured tab.
- evidence: read
- severity: medium
- fix: src/react/LayoutContext.tsx, src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: preview placements read without checking the layout owner
- confidence: sure

## A locked drag handle still blocks touch scrolling
- where: src/react/dnd/DragHandle.tsx:40 (DragHandle)
- scenario: Set lock.move on a panel with a DragHandle inside a scrolling area. A swipe beginning on the handle cannot drag because useDragHandle supplies a no-op. It cannot scroll either because DragHandle still sets touch-action: none. The locked grip should leave the swipe available to the scroller.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: touch ownership ignores whether the handle can drag
- confidence: sure

## Locked reorder panes still suppress touch scrolling
- where: src/react/dnd/useReorderSources.ts:231 (useReorderSources)
- scenario: In a scrolling list with reorder enabled, lock move on one pane. A touch on it is refused by canReorder, but the wrapper still receives touch-action: none in whole-pane mode, and its marked grip still receives the claim policy in handle mode. Swipes started there do neither operation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: touch claims assigned independently of reorder permission
- confidence: sure

## Imperative iframe drags render their ghost in the wrong viewport
- where: src/react/dnd/DragProvider.tsx:150 (DragOverlayPortal)
- scenario: A grip rendered into a same-origin iframe uses the documented imperative controller accessor and calls tryBegin with the iframe's targetWindow and client coordinates. The controller hit-tests in that iframe. Because no tracked press recorded an origin, DragOverlayPortal falls back to the outer document, draws the ghost at those coordinates in the wrong viewport, and changes the outer document's cursor.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/dnd/pointerDrag.ts
- size: function
- cause: overlay and controller use separate drag document sources
- confidence: sure

## A pending reorder press can outlive a change to its grip
- where: src/react/dnd/useReorderSources.ts:209 (useReorderSources)
- scenario: In reorder: 'handle' mode, press a marked grip and let the host remove its data-windease-handle attribute while the pointer is still down, for example when entering inline editing. If the pointer then crosses the threshold or its hold timer fires, the pane starts dragging from the now-unmarked region. The wrapper and membership are still intact, so the begin-time check never notices that the original target lost grip ownership.
- evidence: read
- severity: low
- fix:
- size: function
- cause: grip eligibility checked only on pointerdown
- confidence: sure

## An empty stack's incoming preview loses its tab band
- where: src/react/dnd/useStack.ts:59 (useStack)
- scenario: Hover an incoming panel over an empty stack configured with headerSize: 30, with its overlay reading useStack inside the stack's layout scope. The preview strategy emits the 30px band on the incoming panel's channels. The stack still has no committed tabs, so the hook cannot read tabs[0] and reports no band even though the preview reserves it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: band lookup requires a committed child
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 10 findings, files read: 12 -->
