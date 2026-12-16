## Keyboard reveal can commit while an unarmed pointer gesture owns the button
- where: src/react/RevealHandle.tsx:351 (onKeyDown)
- scenario: Press and hold the reveal button with a mouse in a browser that focuses buttons on press, then press Space without moving the pointer. The key handler reveals the pane immediately while the pointer gesture is still active and unarmed. The equivalent assistive click is guarded by `press.current`; the explicit key path should honor the same ownership.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active-pointer guard missing from the key handler
- confidence: sure

## Custom click affordances ignore the default click-to-raise behavior
- where: src/react/affordances.tsx:408 (AffordanceLayer)
- scenario: Set `raise: 'click'` on a desktop, then replace its control renderer with the documented function form and dispatch a `click` from a lower window's minimize button. The default `ClickAffordance` raises the window before dispatch, while the replacement receives a dispatcher that only applies the strategy event. The same control leaves the window behind its siblings after minimizing and restoring.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raise behavior attached to the default element instead of the click dispatch contract
- confidence: sure

## A pager behind a desktop window clips the window's resize handles
- where: src/react/affordances.tsx:386 (AffordanceLayer)
- scenario: Use `desktopStrategy(pageStrategy(gridStrategy))` for paged desktop icons, then move a resizable window's bottom edge into the icon pager's bottom bar. The desktop paints the window above its inner pager, but the React layer clips the resize hit area against every page button regardless of depth. If the edge is wholly inside the bar, its hit area becomes zero despite the window being on top.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page-bar clipping ignores paint depth
- confidence: sure

## A CSS-hidden pane can keep the only roving tab stop
- where: src/react/focus/domFocusAdapter.ts:73 (isVisibleFocusTarget)
- scenario: Focus a placed pane, then hide its chrome or an ancestor with `display: none` while keeping its store node shown, for example with a responsive host class. The wrapper still reports computed `visibility: visible`, and its parent strategy can still supply a usable rect. `FocusProvider` keeps the hidden wrapper as the roving entry and leaves visible peers at `tabIndex=-1`. Attempts to focus the hidden wrapper also do nothing in the browser.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility check omits whether the wrapper has a rendered box
- confidence: sure

## A hidden duplicate wrapper masks the visible instance of the same pane
- where: src/react/focus/domFocusAdapter.ts:79 (visibleFocusWrapper)
- scenario: Render the same root twice against one store, as the geometry tests do, and put the first rendering under a withheld WorkspaceRoot while leaving the second visible. Looking up a pane takes the first matching wrapper, rejects it as withheld, and stops. The provider cannot present the pane even though the second rendering has a visible, focusable wrapper.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visibility is checked after the first-match search
- confidence: sure

## A hidden flow renderer overwrites a visible rendition's navigation rects
- where: src/react/focus/useFlowGeometry.ts:67 (useFlowGeometry)
- scenario: Render the same flow root in two responsive views under one GeometryProvider and hide one view with `display: none`. The hidden flow shell remains subscribed and measures zero-sized boxes for its panes. When that measurement runs after the visible rendering, it overwrites the same pane IDs in the shared geometry map. Directional navigation then rules out the panes that are still visible in the other rendering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: non-rendered flow measurements replace live geometry for the same node ID
- confidence: sure

## A workspace seam disappears in a gap between separate overflow frames
- where: src/react/Workspace.tsx:351 (affordanceClip)
- scenario: Put the two workspace roots in separate `overflow: hidden` frames in a flex row with an 8px CSS gap. Workspace computes the seam at the midpoint of that gap, but the two frame clips have an empty intersection. The exception only works if the frames touch exactly, so the otherwise empty gap has neither a pointer handle nor a separator for keyboard resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint clips are intersected across the blank space the workspace owns
- confidence: sure

## A stale control can raise its former child in a different parent
- where: src/react/affordance-hit.ts:24 (raiseOnPress)
- scenario: In a throttled store, move a desktop window to a different desktop with `raise: 'click'` while its old control is still published. Press the old minimize button. The raise helper resolves the window's new parent and raises it there, even though dispatch on the old desktop finds no valid affordance and cannot minimize it. The detached control should have no effect in the destination.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx, src/react/AffordanceHandle.tsx
- size: function
- cause: click raise validates the current parent but has no expected parent
- confidence: sure

## A delayed focus presentation can take focus back from an external toolbar
- where: src/react/focus/FocusProvider.tsx:290 (presentPending)
- scenario: With the DOM caret on an external toolbar, call `store.focusNode` for a pane currently withheld by workspace zoom. Tab to another external toolbar button and activate it by keyboard to remove the zoom. Neither external button runs this provider's focus handlers and there was no pointerdown. When the pane is visible again the old request takes the caret, although the user moved focus while waiting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending presentation is invalidated by outside presses but misses focus changes wholly outside the binding
- confidence: sure

## A shadow scroller's offset is dropped for a slotted absolute pane
- where: src/react/focus/placement-scroll.ts:19 (placementScroll)
- scenario: Put a light-DOM placement slot and its positioned containing block in an open shadow root's scrolling region via a `<slot>`. Scrolling moves that containing block and its absolute pane. The composed-parent walk reaches the scrolling element, but DOM `contains` returns false for the slotted light-DOM containing block, so published navigation geometry keeps the pane at its unscrolled position even on a fresh measurement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: composed ancestry is tested with light-DOM containment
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

<!-- done: 10 findings, files read: 9 -->
