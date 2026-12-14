## A viewport that mounts in a child-only commit is never measured
- where: src/react/useContainerLayout.ts:104 (useElementBinding)
- scenario: A component calls the documented useContainerLayout hook with an object ref passed to a child. The child initially renders a placeholder and later mounts the measured div via its own state or a Suspense retry. The hook's component does not commit again, so its effect never sees the new element. Since the previous ref was null, there is no ResizeObserver to discover the attachment either. Layout remains without a viewport until some unrelated update reaches the hook.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref attachment detected only by the hook's own commits or observation of an old element
- confidence: sure

## A detached viewport can leave its old layout active
- where: src/react/useContainerLayout.ts:191 (useContainerLayout)
- scenario: A child toggles off the div that supplies a still-mounted useContainerLayout caller's measured viewport. Even when the old element's ResizeObserver delivers the detach and useElementBinding sees a null ref, detaching host.observe only disconnects the observer. The passive effect that clears the viewport has no new commit to run on, so the old dimensions remain available to the strategy and its callers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearing the viewport is detached from measurement teardown
- confidence: sure

## Replacing a zone can reject a retained panel's valid pin
- where: src/react/useNodeBinding.ts:188 (useNodeBinding)
- scenario: Render a keyed Zone followed by two separately rendered Panels with explicit parentId. Keep the first panel mounted with pinned={1}, and replace both the Zone and the second panel by changing their keys. The first panel is recovered while the new Zone's insertion effect drains its parent waiters. The second panel's insertion effect is later in the commit, so the first panel is the only child when its recovery tries slot 1. The resulting PinIndexError is saved and thrown by the layout effect even though the final sibling set has two slots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recovery reconciles pins before all insertion effects register siblings
- confidence: sure

## Unmounting a zone recreates a dragged-in JSX panel under its original parent
- where: src/react/useNodeBinding.ts:212 (useNodeBinding)
- scenario: Declare a Panel in one Zone, drag it into a separately mounted worktree Zone, then unmount the worktree without rehome. As documented in the README's Workspace section, removing the worktree should destroy the dragged-in panel. Teardown cascades through it, then sees the still-mounted JSX owner and immediately recreates the panel under its original declared parent with factory defaults.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: descendant recovery ignores whether store membership matches JSX parentage
- confidence: sure

## A changing overflow margin can overwrite a consumer's explicit margin
- where: src/react/useContainerLayout.ts:460 (useOverflowOrigin)
- scenario: Render a scrollable desktop Container with style={{ margin: 12 }} and drag a window past its left edge. The new generated marginLeft is set on the DOM, while React leaves the unchanged margin shorthand alone. The generated longhand replaces its left component, yet useOverflowOrigin treats the explicit shorthand as authoritative and skips the scroll adjustment, so the entire desktop shifts.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: generated margin is applied even when compensation treats it as overridden
- confidence: sure

## The documented inline reorder grip fails to claim touch swipes
- where: src/react/styles.css:137 (handle-only reorder scope)
- scenario: Use README's reorder: 'handle' example with a plain <span data-windease-handle> inside a row in a touch scroller. The span is a non-replaced inline element, so touch-action: none has no effect on it. The row deliberately leaves touch-action unset. A swipe starting on the visible handle can therefore scroll and cancel the drag instead of dragging the row.
- evidence: read
- severity: medium
- fix: README.md
- size: line
- cause: touch-action applied to a non-replaced inline box
- confidence: sure

## A workspace root's placement margin leaves gaps when zoomed
- where: src/react/styles.css:190 (zoomed workspace root rule)
- scenario: Give a WorkspaceRoot a margin via its class or style to space it from a sibling. Zoom that root. Absolute positioning with inset: 0 and automatic size fits its margin box, so the visible root is inset by its ordinary placement margins even though it should fill the positioned workspace.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx
- size: function
- cause: zoom clears position and size overrides but retains margins
- confidence: sure

## Rehome publishes moves for panels that JSX is about to destroy
- where: src/react/useNodeBinding.ts:211 (useNodeBinding)
- scenario: Unmount a Zone with rehome pointing to a surviving Zone and with its own nested JSX Panel. Parent insertion-effect cleanup runs before descendant cleanup, so unregisterNode moves the still-registered Panel to the destination and emits node.moved. The Panel's cleanup then destroys it. A destination listener or strategy land hook sees an arrival for a panel that should simply go away with its JSX.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: rehome uses every store child before JSX descendants clean up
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

<!-- done: 8 findings, files read: 8 -->
