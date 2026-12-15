## Marked inline grips other than spans cannot claim touch drags
- where: src/react/styles.css:133 (claim grip rules)
- scenario: In a scrollable container using reorder: 'handle', render the grip as an inline <i data-windease-handle> icon. The grip receives touch-action: none, but CSS touch-action does not apply to non-replaced inline elements. Only span grips get an inline-block box, so moving a finger on the icon can scroll and cancel the drag even though the documented grip attribute is present.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: touch-action box fix restricted to span
- confidence: sure

## Logical margin ownership is wrong when writing direction is inherited explicitly
- where: src/react/useContainerLayout.ts:581 (useOverflowExtent)
- scenario: Set a scrolling desktop container's style to direction: 'inherit' under an RTL wrapper, with marginInlineEnd set to 24. When a window goes past the left edge, the hook reads computed rtl but uses the authored inherit keyword in its place, treats inline-end as the right edge, and generates a physical left margin and scroll correction over the authored left margin. The authored margin should take precedence without a layout-generated correction. The same problem occurs with writingMode: 'inherit' in a vertical layout.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: authored CSS values override computed writing axes
- confidence: sure

## A viewport element that appears after the layout commits can stay unbound
- where: src/react/useContainerLayout.ts:128 (useElementBinding)
- scenario: A component calls useContainerLayout(id, viewportRef) and gives viewportRef to a child whose own state controls when its viewport element appears, such as after an async loading screen. The first binding sees null and installs no observer. The child's later commit assigns ref.current without rerendering the hook's component, so the layout still has no measured viewport until an unrelated render.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: ref mutations are only sampled on the binding component's commits or an already bound element's resize
- confidence: sure

## Unmounting a preset throws if its rehome destination is destroyed but still registered
- where: src/react/useNodeBinding.ts:117 (rehomeTarget)
- scenario: Destroy the designated destination through its lifecycle machine while leaving its record registered, as in the retained destroyed preset regression, then remove a Zone with rehome pointing there. isContainer still succeeds, so cleanup supplies the target to unregisterNode. The store throws rehome-destroyed-parent even with force, leaving the unmounted Zone and its children registered. Cleanup should fall back to cascade when the destination cannot take children.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: rehome validation checks capability but skips lifecycle
- confidence: sure

## Waiting children stay missing when their locked parent is promoted through the Store
- where: src/react/useNodeBinding.ts:368 (useNodeBinding)
- scenario: Start with an arrange-locked leaf Panel, then declare its container prop and mount a child Panel while retaining the lock. The child waits as in the deferred-promotion preset test. Promote the parent with store.ensureContainer(id, strategy, config, { force: true }). The initial waiter has no container.added subscription, and on the parent's next commit the existing container skips the only ready call in the promotion effect. The child stays unregistered or throws on a later layout effect despite the parent now being a container.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: parent waiters only wake when the binding itself adds the capability
- confidence: sure

## A retained panel can disappear when its parent prop changes during the old zone's removal
- where: src/react/useNodeBinding.ts:99 (declaredDescendants)
- scenario: Render a Panel in an earlier branch with explicit parentId A and Zone A inside a later branch that remains mounted. In a single update point the Panel at existing Zone B and remove Zone A from the later branch. The earlier Panel's insertion effect records B before A's unmount cleanup. The old Store record still belongs to A, but declaredDescendants excludes it because its latest declared parent is B. A's cascade removes the Panel, and its mounted binding has no waiter or recovery to register it under B. The same parent change should recover the retained binding regardless of sibling traversal order.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cascade recovery compares current props against pre-cascade membership
- confidence: sure

## A zoomed scroll frame clips the edge of a container with a class-based margin
- where: src/react/useContainerLayout.ts:601 (zoomedScrollFrame)
- scenario: Give a scrolling Container an 800px viewport, view.scale of 0.5 and a class that applies margin-left: 24px. The frame is 400px wide and clips overflow. Only margins from the style prop move to the frame, so the class margin shifts the absolute box 24px inside the frame and its far edge is clipped permanently. The margin should space the rendered footprint and leave the far edge reachable.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: scroll-frame bounds ignore margins from the CSS cascade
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
