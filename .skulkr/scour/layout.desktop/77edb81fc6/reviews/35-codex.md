## A minimized icon loses its node kind before the inner strategy sees it
- where: src/layout/desktop/place.ts:56 (projectIcon)
- scenario: Wrap a custom icon strategy that groups a `kind: 'panel'` and a `kind: 'group'` into different rows. Both keep their kinds when marked `icon: true`, but minimizing the same windows under `minimize: 'icon'` hands the inner strategy two items with no kind. The inner layout and acceptance hooks should still receive each node's kind after its size is projected.
- evidence: read
- severity: low
- fix: src/layout/desktop/place.ts
- size: line
- cause: icon projection omits kind
- confidence: sure

## A scrolled-to window cannot shrink its trailing edge past the desktop origin
- where: src/layout/desktop/resize.ts:77 (edgeRange)
- scenario: In an unclamped scrollable desktop, drag a resizable 200px-wide window to x=-100, scroll left to reach it, then drag its east edge 150px left. With the default 12px minimum, the new width should be 50px with the west edge fixed. The east edge stops at x=0, leaving a 100px width, because the minimum edge position is clamped to zero even on a shrinking gesture. The mirrored case at the far desktop edge is the same for west and north handles.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: line
- cause: shrink bounds include the viewport border
- confidence: sure

## Desktop arrival preview ignores the pinned child order supplied by the caller
- where: src/layout/desktop/layout.ts:59 (desktopGeometry)
- scenario: A direct layout caller supplies three implicit windows in order A, P, B with P pinned in slot 1. The caller previews a missing arrival X with `insertItem`, `insertIndex: 0`, and `insertOrder: ['X', 'P', 'A', 'B']`, the intended order after preserving the pin. Desktop inserts X before A and lays out X, A, P, B, drawing A and P in each other's cascade positions relative to the committed order. The documented missing-arrival fallback should use the supplied full order.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts, src/layout/preview-items.ts
- size: function
- cause: arrival splicing uses only the insertion index
- confidence: sure

## Cycling an unmoved shade can permanently take a window out of the cascade
- where: src/layout/desktop/dispatch.ts:130 (holdMinimizedWindows)
- scenario: Use `wrap: true`, default cascade 24, and a 300px-high desktop. With an 80px-high window followed by an implicitly positioned 290px-high window, the second window wraps to (0, 0). Minimizing it would make it fit at (24, 24), so the toggle holds it at (0, 0) by writing explicit coordinates. Restoring it leaves those coordinates in placement because the shade record is only saved for a window that already had both coordinates. Resize the desktop to 400px high and the restored window stays at (0, 0), overlapping the first window instead of returning to its cascade position (24, 24).
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop-controls.ts
- size: function
- cause: shade restore records only fully explicit positions
- confidence: sure

## An inner navigation veto can trap focus on a fallback shade
- where: src/layout/desktop/strategy.ts:247 (desktopStrategy.navigate)
- scenario: Wrap an icon strategy that can show one icon and whose directional navigation returns null at a row boundary. Fill its icon slot, then minimize another focusable window so it becomes a visible fallback shade. Arrow navigation from the shade still goes through the icon strategy, since its minimized flag passes `isIcon`. The icon strategy's null prevents the focus resolver from selecting a visible desktop window in that direction. A fallback shade should use desktop geometry just like other windows outside the icon layer.
- evidence: read
- severity: low
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: navigation routes by requested layer instead of resolved layer
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize-edge.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 5 findings, files read: 9 -->
