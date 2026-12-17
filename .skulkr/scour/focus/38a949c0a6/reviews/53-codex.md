## Headless focus projection drops the layout inputs supplied by the renderer
- where: src/focus/strategy-visibility.ts:301 (shownChildren)
- scenario: A canvas calls runStrategyForContainer with shelfStrategy, a viewport, and measured natural sizes for children that ask for content sizing and have no preferred size. The shelf lays those children out. When the focused child closes, the focus projection re-runs the shelf with the remembered viewport but no natural sizes, so the remaining visible children become unplaced and focus can leave the shelf. The same reconstruction reads the store's strategy state even when the headless caller rendered with an explicit state it manages itself, so it can also project the wrong page.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless projection remembers only strategy and viewport
- confidence: sure

## Unhosted strip capacity changes leave withheld panes in the navigation ring
- where: src/focus/strategy-visibility.ts:126 (hasCurrentFocusLayout)
- scenario: A rectangle-only GeometrySource still holds two measured sibling rectangles when an unhosted built-in strip is changed to maxItems: 1. The strip's visibility query excludes the second pane without needing a viewport, but navigation treats the query as non-authoritative unless the strip is zoomed and F6 can still choose the withheld pane.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: authority depends on zoom instead of a definitive capacity result
- confidence: sure

## A net-zero reorder transaction still announces a move
- where: src/focus/announcer.ts:234 (bindAnnouncer)
- scenario: With A focused in [A, B], run one store.transact that reorders A to index 1 and then back to index 0. Both events arrive after commit, with the final order [A, B]. The first event compares equal and stays silent, but the second compares its intermediate prior order [B, A] to the final order and says A moved to position 1 of 2. The committed position never changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compares each event's intermediate origin against committed truth
- confidence: sure

## A drag supplied through ContainerHost opens a strip pane visually but leaves it out of keyboard navigation
- where: src/focus/strategy-visibility.ts:359 (shownChildren)
- scenario: Set a strip host's active drag with host.setDrag and use collapse({ dragTo: 32 }) for an empty focusable tray. Give the resolver a GeometrySource that reports the tray's positive placed rectangle and omits the optional activeDrag callback. The host's layout places the tray and isOpenPane can read the drag from the host, but the visibility projection only records the tray as drag-opened when the drag came from GeometrySource. It excludes the tray before isOpenPane can admit it. The same layout is navigable when the geometry repeats the host's drag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag-open detection checks the override rather than the resolved drag
- confidence: sure

## A throwing host child filter aborts directional resolution before the strategy guard
- where: src/focus/resolve.ts:136 (builtinResolve)
- scenario: Attach a host whose strategy implements navigate and whose includeChild throws for a child missing its application record, as in the succession test for a throwing host predicate. A Right intent throws while building the strategy's items, before reaching the try block. An independently measured pane in another root could answer the same direction through geometric fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: override input preparation is outside the fallback guard
- confidence: sure

## Enabling a throttle makes headless navigation forget the container's layout
- where: src/focus/strategy-visibility.ts:109 (notedLayout)
- scenario: Use a throttled Store and a canvas that calls runStrategyForContainer with pageStrategy under the strategy ID page. After flushing publication, start on a page-0 pane with cached geometry for a sibling on page 1. Navigation looks up its published parent by the frozen lifecycle view, whereas rendering recorded the strategy under the live machine. The visibility projection disappears and Next can focus the off-page sibling. Flushing does not repair the machine identity mismatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: published lifecycle views and live machines are different cache keys
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 6 findings, files read: 9 -->
