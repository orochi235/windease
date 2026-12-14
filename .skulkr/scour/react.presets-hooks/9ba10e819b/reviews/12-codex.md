## Nested geometry stays stale when an internal scroller moves a slot without moving its root
- where: src/react/focus/usePublishGeometry.ts:80 (usePublishGeometry)
- scenario: Use the nested host scroller from the parent-first refresh test in Container.root-origin.test.tsx and scroll it 40px. The root's capture listener only reruns the root publisher. Its own box and the logical placement of the inner container remain unchanged, so there is no registry commit to rerun the nested publisher. A consumer calling useGeometrySource().rectOf(pane) still reads y=55 instead of y=15 until an explicit refresh or an unrelated render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll refresh stops at the root publisher
- confidence: sure

## Geometry drops a pane while the published tree still renders it in its old parent
- where: src/react/focus/usePublishGeometry.ts:224 (usePublishGeometry)
- scenario: In a Store with a nonzero throttle.notifyMs, publish two placed containers and a visible pane in the first. Move the pane to the second with moveNode, then refresh geometry before the notification window closes, for example by pressing an arrow under FocusProvider. The old published layout and DOM still contain the pane, but the first publisher drops its rect because the truth record already names the second parent. The second publisher has no committed placement yet, so the still-visible pane disappears from directional navigation until publication.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: truth membership used to filter published placements
- confidence: sure

## A scroll offset makes a nested pane lose its destination during a placement transition
- where: src/react/focus/usePublishGeometry.ts:209 (usePublishGeometry)
- scenario: In the nested scroller setup in Container.root-origin.test.tsx, leave the scroller at scrollTop=40 and change the outer strategy's placement of the inner container from x=25 to x=125 with settle enabled. While the inner slot is still at x=25, refresh as FocusProvider does before an arrow key. The inner container's registry rect is already at x=125, but because any intervening scroll offset disables the slot correction for both axes, its pane at local x=5 publishes near x=30 instead of x=130. Keyboard scoring uses different horizontal positions for the slot and its subtree even though the scroll is purely vertical.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll detection discards the logical slot correction on both axes
- confidence: sure

<!-- The listed src/react/presets.tsx is absent at frozen commit 2af46dfe04426bb98a2bdd86925eeb88330cd9a2. Commit 4bf2f1c split it into src/react/presets/. -->

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 3 findings, files read: 4 -->
