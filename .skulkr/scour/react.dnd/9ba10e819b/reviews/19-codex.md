## A move-locked reorder pane still prevents touch scrolling
- where: src/react/dnd/useReorderSources.ts:245 (useReorderSources)
- scenario: Set reorder: true on a scrolling container and lock.move on a child, or lock.dragOut on its parent. A finger swipe starting on that child's wrapper cannot scroll because the wrapper still sets touch-action: none, while onPress refuses to drag. The same happens on a marked grip in handle mode through the claim policy, and on a standalone DragHandle through its inline style. An immovable grip should leave the swipe to the scroller.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts, src/react/dnd/DragHandle.tsx, src/react/dnd/useDragHandle.ts
- size: function
- cause: browser touch claim ignores drag eligibility
- confidence: sure

## Holding a canceled drag past two seconds lets its release click through
- where: src/react/dnd/pointerDrag.ts:92 (consumeReleaseClick)
- scenario: Start a mouse drag on a button using useDragHandle, press Escape while the mouse button is still down, wait more than two seconds, then release over the button. The release listener has expired, so the browser can activate the button. Canceling a drag should suppress its eventual release click.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: timeout precedes the end of the canceled press
- confidence: likely

## A sticky strip pane offers the wrong trailing insertion seam after scrolling
- where: src/react/dnd/useDropIntentTarget.ts:421 (getDropIntent)
- scenario: In an x strip, make first pane A sticky and 40px wide, and give B and C widths of 100px. Scroll 100px. A paints at screen x 0–40 over B's trailing edge, and C starts at 40. Dropping an incoming pane at x 30 sorts the measured panes B, A, C. The midpoint scan passes both B and A, and visibleIndex anchors before C, yielding order A, B, incoming, C. The trailing half of A should offer the seam immediately after A.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: visual coordinate sorting conflates sticky offsets with child order
- confidence: sure

## A drop target stays bound to a detached element when a child replaces its forwarded ref
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A component calls useDropTarget with a stable ref and passes it to a child that switches its keyed root element using its own state. React updates the ref, but the component owning the hook does not render, so its layout effect never rebinds. Hit tests keep measuring the detached root and the live root cannot receive drops.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: design
- cause: ref attachment changes are detected only on owner renders
- confidence: sure

## An unrelated layout preview clears a stack's active tab
- where: src/react/dnd/useStack.ts:64 (useStack)
- scenario: Render a tab strip for a nested stack in the enclosing Container's overlay and call useStack with the nested stack ID. The hook normally falls back to the nested stack's configured active tab. When the enclosing Container previews an incoming panel, its placement map holds its own preview source, so the nested stack reports activeId as undefined even though it is still showing its active child.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts, src/react/LayoutContext.tsx
- size: design
- cause: preview placement read without checking layout ownership
- confidence: sure

## An imperative iframe drag renders its overlay in the parent document
- where: src/react/dnd/DragProvider.tsx:150 (DragOverlayPortal)
- scenario: Render a controller consumer into an iframe with a React portal and start an imperative drag with tryBegin(id, { targetWindow: iframe.contentWindow, cursor }). Hit-testing and window listeners use that iframe, but documentForDrag is populated only by trackPress. The overlay appears in the surrounding document at iframe-relative coordinates, and the default cursor rule is added to that surrounding document.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/dnd/DragProvider.tsx, src/react/dnd/pointerDrag.ts
- size: function
- cause: overlay origin and controller window come from separate sources
- confidence: sure

## A custom grid hit-test receives stale DOM order after a pane is raised
- where: src/react/dnd/useDropIntentTarget.ts:401 (getDropIntent)
- scenario: Use a one-column grid with raise: 'focus', panes A, B, C, and a dropIntent that delegates to resolveDropIntent with a custom band and translates its insert index with visibleIndex. Focus A so the grid lays out B, C, A while Container keeps the DOM order A, B, C. In the lower half of B the callback scans A's midpoint first and returns the seam before A, which visibleIndex maps to the slot after C. The seam should be immediately after B, as it is with the built-in hit-test.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: store-order normalization skipped for custom resolvers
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

<!-- done: 7 findings, files read: 12 -->
