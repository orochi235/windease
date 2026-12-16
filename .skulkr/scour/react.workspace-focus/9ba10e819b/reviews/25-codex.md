## An outer Zone unmount destroys JSX panes that an inner Zone should rehome
- where: src/react/useNodeBinding.ts:371 (useNodeBinding)
- scenario: Mount an outer Zone containing an inner Zone with rehome set to a surviving destination. Mount a Panel as a JSX sibling of the outer Zone with parentId set to the inner Zone. Remove the outer Zone while leaving the Panel mounted. The inner Zone's nested rehome excludes the Panel based on its owner marker, then the outer cascade unregisters it. The Panel should move to the destination like a surviving explicit child does when the inner Zone is removed on its own.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested rehome treats JSX ownership as JSX ancestry
- confidence: sure

## A measured ref stays unbound when its viewport returns after a child-only hide
- where: src/react/useContainerLayout.ts:137 (useElementBinding)
- scenario: A host calls useContainerLayout with a ref passed to a child that owns a show/hide toggle. The initially visible viewport is bound. When the child removes it, the detached element's observer can see the null ref and disconnect. When the child renders a new viewport in a later commit, the host has neither a layout effect for that commit nor an observer left to discover it. The previously working layout remains unmeasured until the host rerenders.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref replacement detection observes only the previous element
- confidence: sure

## Zooming out drops grid and flex placement authored through className
- where: src/react/useContainerLayout.ts:681 (zoomedScrollFrame)
- scenario: Render a scrollable Container as a grid item with className selecting grid-area: board, or as a flex item with a class setting order. Change view.scale from 1 to 0.5. The wrapper becomes the grid or flex item while the class stays on the now absolutely positioned inner box. The frame is auto-placed or uses default flex order, so zoom moves the entire container to another slot. The same properties keep working if supplied as inline style.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: frame transfers only inline item styles
- confidence: sure

## A zoomed scroll frame resolves percentage box sizes against itself
- where: src/react/useContainerLayout.ts:698 (zoomedScrollFrame)
- scenario: Give a Container with scrollRef a style width of 150% inside a 400px scroller and a view scale of 0.5. The authored 600px box should draw at 300px. Zoom makes the inner box absolute and leaves its percentage width on that box, so it resolves against the new frame. The frame starts at 200px from the viewport and reads an inner width of 300px, which cannot increase the 200px frame. The inner box draws at 150px and the strategy's children can extend beyond the authored box.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: authored box percentages use a different containing block after zoom
- confidence: sure

## A gesture refuses to begin in a descendant's layout effect after Suspense reveals it
- where: src/react/useGesture.ts:50 (useGesture)
- scenario: A component using useGesture gives the handle to a child that begins an operation in its layout effect. An already visible subtree suspends and then reveals. Hiding cancels the old gesture and clears mounted. On reveal the child's layout effect runs before the hook's layout effect restores mounted, so the new operation is refused as unmounted. The same child effect can start it on first mount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gesture availability restored after descendant layout effects
- confidence: sure

## The nested rehome path discards a destination that will survive the same unmount
- where: src/react/useNodeBinding.ts:369 (useNodeBinding)
- scenario: An outer Zone declares rehome to an archive. It contains an inner JSX Zone and an imperatively registered tray as siblings in the store. The inner Zone declares rehome to the tray and contains an imperative pane. Removing the outer Zone moves the tray to the archive, but the inner rehome was skipped because the tray was initially inside the outer Zone. The pane is destroyed even though the tray survives and was never inside the inner Zone.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: destination eligibility ignores the outer rehome plan
- confidence: sure

## The zoomed scroll frame clips shadows and visual overflow the host leaves visible
- where: src/react/useContainerLayout.ts:689 (zoomedScrollFrame)
- scenario: In a wide scroller, render a fixed-size Container whose rightmost pane has a CSS box-shadow extending past the container edge. The host allows the effect to paint into unused space inside the scroller. Changing view.scale from 1 to 0.5 adds a frame that clips at the computed placement extent, cutting the shadow even though the scroller has room to show it. The view prop's clipping policy leaves that decision to the host.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: scroll-footprint correction clips visual overflow
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 7 findings, files read: 8 -->
