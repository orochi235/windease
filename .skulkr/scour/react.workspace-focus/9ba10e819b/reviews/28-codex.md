## An outer unmount destroys externally declared panes that the inner Zone should rehome
- where: src/react/useNodeBinding.ts:371 (useNodeBinding)
- scenario: Render an outer Zone containing an inner Zone with rehome set to a surviving destination. Render a Panel elsewhere in JSX with parentId pointing at the inner Zone. Unmount just the outer branch. The inner binding's rehome set excludes every JSX-owned direct child, including this surviving Panel. The cascade destroys it and recovery waits for the disappeared inner Zone. When the inner Zone is removed directly, the same Panel is rehomed because only children in the departing JSX subtree are excluded.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: JSX ownership substituted for JSX ancestry
- confidence: sure

## A deferred scroll wrapper can stay unobserved after it mounts
- where: src/react/useContainerLayout.ts:142 (useElementBinding)
- scenario: Pass a stable scrollRef to Container and attach it to a wrapper that mounts from a child's own state update. The layout-owning component commits while the ref is null and installs no observer. Mounting the wrapper does not commit that component, so viewport measurement and scroll tracking can remain disconnected. The same gap occurs if an observed wrapper is removed, the observer sees null, and a replacement mounts in a later child commit. Container's scrollRef surface accepts a ref object, so the callback-ref state workaround documented for useContainerLayout's element input does not apply to that prop.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/react/Container.tsx, src/react/presets/props.ts
- size: design
- cause: plain ref changes are unobservable while no element is bound
- confidence: sure

## A growing left margin can lose the scroll anchor in RTL
- where: src/react/useContainerLayout.ts:878 (compensatedScroll)
- scenario: An RTL desktop scroller has a horizontal range of 200 and is at scrollLeft -180. A layout update grows the left margin by 20 and removes 120 pixels of right overflow, shrinking the range to 100. The browser first clamps scrollLeft to -100. Preserving the origin requires scrollLeft -60 (200 - 180 + 20 - 100). The hook reads the clamped value because the margin grew, computes +20, and the browser clamps that to 0. The vertical reversed axis has the same problem.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: clamp recovery tests margin direction instead of range contraction
- confidence: sure

## A flex scroller can shrink the zoom frame and permanently clip panes
- where: src/react/useContainerLayout.ts:687 (zoomedScrollFrame)
- scenario: Put a 600px layout at scale 0.5 in a 300px-wide flex row with overflow auto and a fixed-width sidebar. With the default flex shrink, the generated 300px frame can shrink below 300px because its layout box is absolutely positioned and contributes no intrinsic minimum. The frame clips the end of the rendered layout, so the outer scroller cannot reach it. The generated frame needs to retain the computed scroll footprint under default sizing.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: line
- cause: clipping frame uses default flex shrink
- confidence: sure

## A nested placed pane can cover the armed-destruction hatch
- where: src/react/styles.css:159 (armed pane pseudo-element)
- scenario: Arm a seam to bury a Zone containing a placed child with an opaque background and a positive layout depth, for example a nested desktop panel. The hatch pseudo-element paints at auto stack level underneath the child. The seam thickens, but the covered pane loses the visual cue that identifies what release will destroy.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: function
- cause: hatch paints below positive child stacking levels
- confidence: sure

## Changing inherited text direction can leave overflow margins on the wrong side
- where: src/react/useContainerLayout.ts:582 (useOverflowExtent)
- scenario: A desktop board uses style={{ marginInlineStart: 24 }} inside a fixed-size scroller and has windows extending to negative x. The app switches the ancestor's dir from ltr to rtl while preserving the mounted board, as in a locale switch. The browser moves the authored margin to the right, but the hook only resolves direction when the board commits. Until another board update, the generated left margin is missing and the scroller cannot reach all the negative-x content.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts
- size: function
- cause: inherited CSS axes cached without observing changes
- confidence: sure

## A fixed viewport can paint before its placements update
- where: src/react/useContainerLayout.ts:266 (useDropContainerLayout)
- scenario: Render a store-driven Container with a fixed viewport, then change the viewport prop from 800 × 600 to 400 × 300 in a non-interaction render. The host still supplies placements from the previous extent when React commits the smaller DOM box. The passive effect writes the new extent after React can paint, so panes can briefly overlap or be clipped. On first mount the same ordering can paint the sized container before its panes appear.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts
- size: function
- cause: declared layout input applied in a passive effect
- confidence: likely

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
