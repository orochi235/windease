## Raising a desktop before attaching its renderer changes cascade positions
- where: src/store/focus/focus.ts:117 (raiseRankMode)
- scenario: Register a desktop with strategy ID `desktop` and two shown windows sized by preferred hints, then call `store.raise(first)` before attaching the documented desktop strategy registry. The store reorders the windows because it cannot resolve the strategy yet. When the desktop renders, both windows have traded cascade positions. The documented desktop raise preserves those positions and writes rank.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: desktop raise depends on renderer registration
- confidence: sure

## Desktop raise counts icons as windows when deciding whether a raise is needed
- where: src/store/focus/focus.ts:134 (raisedRank)
- scenario: Attach a desktop with an inner shelf and order one window before one visible `icon: true` child. Raising the window writes a new rank and emits `node.placementChanged` even though it was already the frontmost window and the icon always paints beneath it. The desktop Depth control filters its peers to placed windows before deciding their order.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: desktop rank peers include the icon layer
- confidence: sure

## Raising a window in a paged desktop ignores the window's paint rank
- where: src/store/focus/focus.ts:118 (raiseRankMode)
- scenario: Attach `pageStrategy(desktopStrategy())` with two overlapping windows on the same assigned page, with ranks 0 and 1. Raise the window at rank 0. The registered strategy is named `page(desktop)`, so the store can only reorder the windows. The inner desktop still paints rank 1 on top after the call.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: desktop detection checks only the outer strategy name
- confidence: sure

## The public event contract gives the wrong timing for listener-triggered mutations
- where: src/store/events.ts:23 (StoreEvents)
- scenario: A `node.registered` listener calls `store.showNode(id)` and then checks whether its `node.transitioned` listener ran. The event interface promises delivery before the call that made the event returns, but the transition is appended to the active delivery queue and runs after the registration listener returns. Document the queued delivery so callers can distinguish committed state from listener side effects.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: line
- cause: event documentation omits reentrant delivery
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 4 findings, files read: 8 -->
