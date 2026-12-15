## A pending child can miss its parent's imperative promotion
- where: src/react/useNodeBinding.ts:220 (useNodeBinding)
- scenario: An arrange-locked Panel gains a container prop and a nested Panel in the same commit. The parent cannot promote itself, so the child waits without subscribing to container.added. The host then uses the documented force override to promote the parent imperatively. No waiter is notified, and a later React commit skips ready because the parent already has a container. After the pending flag clears, a subsequent child commit can even throw that its existing parent has no container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial parent waiters miss imperative capability changes
- confidence: sure

## Rehome destroys a mounted JSX child outside the removed parent's subtree
- where: src/react/useNodeBinding.ts:302 (useNodeBinding)
- scenario: Render a Zone with rehome pointing to another Zone and a sibling Panel with an explicit parentId pointing to the first Zone. Remove the first Zone while keeping the sibling mounted. The cleanup classifies the sibling as unmounting because its declared parent matches the removed Zone. It destroys the Panel before rehoming, then recovery waits for the removed Zone to return. The surviving Panel should move to the destination with its state intact.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: declared store parent is used as proof of JSX teardown
- confidence: sure

## Element bindings miss an element that first appears in a child-only commit
- where: src/react/useContainerLayout.ts:118 (useElementBinding)
- scenario: A custom container calls useContainerLayout with a viewport ref and passes that ref to a child that renders its box only after loading. The child shows the box in a commit driven by its own state. The hook owner does not commit, and because the initial ref was null no ResizeObserver exists to recheck it. The viewport stays null and the strategy never places the panes until the hook owner commits for some other reason.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref changes are only sampled on owner commits and old-element resizes
- confidence: sure

## Overflow origin compensation sends vertical-rl scroll in the wrong direction
- where: src/react/useContainerLayout.ts:640 (useOverflowOrigin)
- scenario: Put a desktop Container with scrollRef in an LTR vertical-rl scroller that already overflows to the left. Drag a window farther left so the generated marginLeft grows. The scroller's horizontal origin is on the right and its scrollLeft range is negative, but the hook takes the LTR branch and adds a positive delta without accounting for the change in range. The scroll clamps or shifts the other windows instead of keeping the layout origin still.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll origin inferred from direction alone
- confidence: sure

## Zoomed scroll frame clips content offset by an authored margin
- where: src/react/useContainerLayout.ts:572 (zoomedScrollFrame)
- scenario: Render a scrollable Container with a 400px viewport, view.scale of 0.5, and style.marginLeft of 40px. The actual box keeps the authored margin and its scaled right edge is at 240px, but the clipping frame counts only the layout-generated margin and ends at 200px. The rightmost 40 screen pixels are clipped and cannot be reached by scrolling.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: clipping bounds omit the authored box offset
- confidence: sure

## Class-authored logical size limits still constrain a zoomed workspace root
- where: src/react/styles.css:185 (zoomed workspace root rule)
- scenario: Give a WorkspaceRoot a host class with max-inline-size: 25rem to cap a sidebar in the ordinary layout, then zoom it in an 800px-wide workspace. The zoom rule resets the physical size limits with a class-and-attribute selector, but an equally specific host selector loaded after the baseline stylesheet still caps the root. WorkspaceRoot's measured inline width cannot override max-inline-size, so the sidebar stays capped in the zoomed state.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx
- size: function
- cause: zoom size limits rely on stylesheet cascade precedence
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

<!-- done: 6 findings, files read: 8 -->
