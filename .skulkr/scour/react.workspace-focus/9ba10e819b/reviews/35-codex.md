## A display-contents drag grip loses ordinary inline touch presses to scrolling
- where: src/react/styles.css:134 (contents-grip touch-action rules)
- scenario: In a scrollable pane with `reorder: 'handle'`, put a text label inside `<span data-windease-handle style={{ display: 'contents' }}><span>Drag here</span></span>`. The marked grip has no box and the inner span remains a non-replaced inline, so the touch-action declarations cannot claim the press. A finger moving the label scrolls or cancels the pointer gesture instead of starting a reorder. The ordinary single-span grip gets an inline-block box through the separate inline-grip rule.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: touch action assigned to non-replaced inline elements
- confidence: sure

## Zooming out changes what an authored percentage width measures
- where: src/react/useContainerLayout.ts:723 (zoomedScrollFrame)
- scenario: In a 1,000px-wide scroller, give a placed `<Container>` a 400px fixed viewport and `style={{ width: '80%' }}`. At scale 1 the box is 800px wide. At scale 0.5 the generated frame becomes its containing block, but `width: '80%'` remains on the absolute inner box. The frame initially uses the 200px scaled viewport, the inner box measures 160px, and the measured box never enlarges the frame. The box draws at 80px instead of showing the same 800px box scaled to 400px.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: authored percentages resolve against the generated scroll frame
- confidence: sure

## Restoring a scroll binding can apply the same leading overflow twice
- where: src/react/useContainerLayout.ts:888 (useOverflowOrigin)
- scenario: Point a state-backed `scrollRef` at a fixed-viewport desktop scroller with 50px of generated leading overflow and enough trailing range. The hook scrolls to 50px to keep the desktop origin still. Set `scrollRef` to `null` temporarily, leaving the same scroller and fixed viewport in the DOM, then restore it. The hook cleared the applied margin on the intervening commit, so it adds 50px to the element's surviving 50px. The desktop origin jumps left 50px when the same element is rebound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: applied margin tracked only for the last element
- confidence: sure

## A gesture started in a child's layout effect can be lost when effects reconnect
- where: src/react/useGesture.ts:21 (useGesture)
- scenario: Under StrictMode, let a child call `begin()` in its layout effect on a gesture created by its parent. The first setup succeeds. The replay cleanup cancels it and clears `mounted`, then React replays the child's setup before the parent's without replaying insertion effects. The second `begin()` returns false and the gesture stays idle. A memoized owner reused on Suspense reveal can encounter the same ordering.
- evidence: read
- severity: low
- fix:
- size: design
- cause: reveal readiness depends on the owner rendering again
- confidence: sure

## A preset's registration listeners can change an arrange-locked container
- where: src/react/useNodeBinding.ts:308 (useNodeBinding registration attempt)
- scenario: Subscribe to `node.registered` before mounting a `<Zone lock={{ arrange: true }}>`. Have the listener restore that zone's saved layout via `store.updateContainerConfig(id, { gap: 24 })`. The preset factory registers an unlocked record, so the listener's separate operation succeeds before the binding applies its declared lock. The same write after registration is rejected, and the initial config change can survive the prop reconciliation.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/Zone.tsx, src/react/presets/panel/Panel.tsx
- size: function
- cause: declared lock applied after the registration event
- confidence: sure

## Replacing a preset parent can leave its retained child's record missing in layout effects
- where: src/react/useNodeBinding.ts:317 (useNodeBinding recovery)
- scenario: Render a Panel with an explicit `parentId` before its separately rendered keyed Zone. Then change the Zone key and update a layout-effect dependency inside the retained Panel in the same commit. The old Zone cascades the Panel's record and queues recovery. The Panel's content effect runs before its own binding drains that queue and reads no Panel in the store. Recovery re-registers the Panel later in that commit, but the effect does not run again with the same dependencies. A consumer using the effect to focus or look up the Panel misses the replacement despite registration being documented to happen before layout reads.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: retained binding recovery drained after descendant layout effects
- confidence: likely

## Stylesheet-driven direction changes leave overflow compensation on the wrong side
- where: src/react/useContainerLayout.ts:584 (observeComputedStyles)
- scenario: A fixed-viewport desktop has generated left overflow and an authored `marginInlineStart` on a box styled RTL by a stylesheet. Change that rule to LTR by replacing the stylesheet text, with no window resize or React commit. The hook watches only attributes on the box and its ancestors, so it keeps treating the authored margin as a right margin. The obsolete generated `marginLeft` can compete with the authored left margin and the scroller retains its old overflow-origin adjustment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: style invalidation misses stylesheet changes
- confidence: likely

## A zoomed scroll frame drops class-based auto centering
- where: src/react/useContainerLayout.ts:778 (useZoomedScrollFrame)
- scenario: Center a fixed-width Zone inside its scroller with a consumer class declaring `margin-inline: auto`. At scale 1 the Zone is centered by those auto margins. Below scale 1 the Zone becomes the absolute inner box. The new outer frame receives the inner box's resolved margin values, which are zero with only its left inset fixed, and never receives the authored auto margins. The smaller footprint snaps to the left edge instead of remaining centered.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/Container.tsx
- size: design
- cause: frame copies used values after removing the box from flow
- confidence: sure

## Zoomed scroll frames clip consumer overlay content at the strategy's extent
- where: src/react/useContainerLayout.ts:742 (zoomedScrollFrame)
- scenario: Use a scrollable Container with visible overflow and an `overlay` that renders an absolute toolbar just beyond the right edge of a fixed viewport. At scale 1 the scroller can reach the toolbar. At scale 0.75 the generated frame clips to the box's measured border and the strategy's reported extent, neither of which includes the toolbar. The toolbar disappears and cannot be scrolled to even though the consumer asked for visible overflow.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: design
- cause: generated clipping ignores overflow from consumer-rendered content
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

<!-- done: 9 findings, files read: 8 -->
