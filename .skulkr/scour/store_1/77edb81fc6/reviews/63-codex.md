## Selecting a tab on another page loses the tab that was showing
- where: src/store/container.ts:274 (setActiveChild)
- scenario: In an assigned pager wrapping a stack with `fallback: 'recent'`, page 0 shows A and page 1 contains B and C. Select B with `setActiveChild`, then select A again. The first switch calculates recent history against page 1 and can record an unseen tab such as C if C is first there. The return switch likewise calculates history against page 0 and fails to record B. The history should record the tab visible before each page switch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page state changes before the old active tab is resolved
- confidence: sure

## A zoomed tab is left out of recent-tab history
- where: src/store/container.ts:103 (recentTabs)
- scenario: In a stack with `fallback: 'recent'`, configure A as active and zoom B, then patch both `zoom: undefined` and `activeId: C`. Hiding C can select A, although B was the tab displayed immediately before C. The departure path already resolves zoom when identifying the tab that was showing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prior selection lookup ignores zoom
- confidence: sure

## The resize event contract gives callers the wrong cancellation behavior
- where: src/store/events.ts:90 (StoreEvents)
- scenario: Drag a strip seam and press Escape. The comment says a canceled drag keeps the last sizes and emits nothing. The ordinary Escape path restores the pre-drag sizes and is silent. If a resize lock acquired mid-drag prevents restoration, the sizes are kept and the event is emitted, as covered in `src/react/seam-cancel.test.tsx`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale event documentation
- confidence: sure

## Raising a desktop window that fell back to a shade can leave it behind another shade
- where: src/store/focus/focus.ts:151 (raisedRank)
- scenario: Use a desktop with `minimize: 'icon'` and a grid icon layer limited to one item. Minimize three sized windows so two fall back to shades. Call `store.raise` on the lower of the two shades. Desktop layout sorts those shades by rank, but the raise code treats them as grid icons and returns before writing a rank. The lower shade should come above the other shade in its window layer.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: design
- cause: raise uses the requested icon mode instead of the drawn layer
- confidence: sure

## A pending arrival retains its store after the pane is unregistered
- where: src/store/container.ts:242 (selectArrival)
- scenario: In a stack with `show: 'dropped'`, use a host filter that only includes visible children. After initial population, register a mounted pane and unregister it before showing it. If the caller keeps the original pane or its lifecycle handle, the pending arrival entry stays live, and its selection closure retains the store and its remaining tree. Removing the pane should release its pending arrival even when it never becomes visible.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: function
- cause: pending selection is cleared only on show
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 5 findings, files read: 6 -->
