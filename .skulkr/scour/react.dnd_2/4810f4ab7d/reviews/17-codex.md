## Wrapped stacks expose floating children as tabs
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Render a floating strategy wrapping a stack with a docked tab and a floating pane. The hook computes the stack's membership and uses it for active-tab selection, but returns the unfiltered tabs array. The floating pane appears in the tab strip and can be activated there even though it cannot occupy the stack body.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: line
- cause: return uses unfiltered tab list
- confidence: sure

## A drop target cannot regain a stationary hover when inert is removed
- where: src/react/dnd/useDropTarget.ts:74 (useDropRegistration)
- scenario: While an accepted target is hovered, an imperative host toggles inert on an ancestor to block drops and later removes it without rerendering the registration. The first mutation invalidates the hover and the subscription disconnects the observer. The second mutation is missed, so the target stays unoffered at the stationary pointer until a new sample arrives.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: observer lifetime tied to winning the hit test
- confidence: sure

## A marked grip stops accepting presses across a shadow boundary
- where: src/react/dnd/useReorderSources.ts:56 (ownHandle)
- scenario: A reorder wrapper in handle mode contains a custom element marked data-windease-handle with a button inside its open shadow root. The actual pointer target is the button from the composed event path, and insideGrip reaches the wrapper. ownHandle uses closest on the button, which never reaches the marked host, so a mouse press on the marked grip cannot start a reorder.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: DOM ancestry used for a composed pointer path
- confidence: sure

## A nested split in element preview mode draws no shade
- where: src/react/dnd/useDropPreview.ts:104 (useDropPreview)
- scenario: A container's custom dropIntent returns a split onto a pane inside a nested container, a destination the drag engine accepts. With splitPreview="element" on both containers, the inner container owns the pane's placement but returns NOTHING because element mode never requests an outcome. The outer container has the split bag but has no placement for the pane, so neither draws the promised half-pane shade.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: element shade gated on a layout outcome
- confidence: sure

## A split shade can persist after the split becomes forbidden
- where: src/react/dnd/useDropPreview.ts:104 (useDropPreview)
- scenario: Hover an accepted split onto a direct child in default layout mode, then set the child's lock.move while the pointer stays still. The store subscription rerenders, and the fresh trial refuses the split. The hovered role still returns drawSplit using the old accepted hover, so the binding shades half the original pane even though release rejects the split.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: stale hover supplies shade after trial refusal
- confidence: sure

## Right-aligned CSS grid columns resolve against unaligned drop tracks
- where: src/react/dnd/useDropIntentTarget.ts:300 (cssGridTracks)
- scenario: Use a left-to-right flow grid 350px wide with grid-auto-flow: column, two rows, three 100px columns and justify-content: right. The drawn columns start at x=50, 150 and 250. The resolver ignores right alignment and models x=0, 100 and 200. Each child's leading edge still matches one of those tracks, so there is no fallback. At x=125, the pointer is visibly in the first column but insertion is computed within the second.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: physical alignment omitted from track offset
- confidence: sure

## A stack wrapper gives up the hover over its floating chrome
- where: src/react/dnd/useDropIntentTarget.ts:519 (useDropIntentTarget)
- scenario: Place a floatingStrategy(stackStrategy) pane inside a splitting parent and position a floating tool over the stack's tab band. Over the tool the target counts any direct child as the stack's shown pane, so it cedes the hover and the outer parent can offer a split in a region where the stack is supposed to retain the drop.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: ceding ignores wrapped stack membership
- confidence: sure

## Hiding a target through CSS leaves its stationary hover active
- where: src/react/dnd/useDropTarget.ts:102 (useDropRegistration)
- scenario: Hover a live target and hide it by changing an ancestor class that sets visibility: hidden while the pointer stays still. The hover observer filters attributes to inert, and the eligible-element check only tests connection and inert ancestry. The drag still displays the old accepted offer until another sample, although the controller's hit test excludes the hidden element.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: hover invalidation omits CSS visibility changes
- confidence: sure

## Wrapped flex insertion skips the empty space within a flex line
- where: src/react/dnd/useDropIntentTarget.ts:410 (flowDropIntent)
- scenario: Use a 200×200 flow zone with flex-wrap: wrap, align-content: stretch and align-items: center. Four fixed 100×30 cards make two 100px-high lines, with the first line's cards occupying only y=35–65. At x=25, y=80 the pointer is still in the first line and before its first card horizontally. The resolver treats that point as a gap between lines and inserts before the third card instead.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: occupied card bounds substituted for flex line bounds
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 9 findings, files read: 5 -->
