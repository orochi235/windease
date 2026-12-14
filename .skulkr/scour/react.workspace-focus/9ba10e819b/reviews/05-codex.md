## JSX presets can hit React's update depth limit with a throttled store
- where: src/react/useNodeBinding.ts:182 (useNodeBinding)
- scenario: Mount a Zone in a Store configured with throttle: { notifyMs: 50 }. Registration schedules publication, then the Zone's layout effect compares the still-unpublished record from getNode with the truth record captured before reconciliation. It forces a synchronous render on every commit, even when reconciliation has stopped changing truth. React can throw Maximum update depth exceeded before the timer can run. Publication itself cannot make the comparison equal either, since the throttled publisher clones node records.
- evidence: read
- severity: high
- fix: src/react/useNodeBinding.ts
- size: line
- cause: comparing published and truth records to detect a local mutation
- confidence: sure

## Settling stays disabled after the resize hold expires
- where: src/react/useSettle.ts:46 (useViewportResized)
- scenario: Resize a Container with settleMs={200} and leave it idle. The resize render removes its transition and publishes settleMs=0 to layout consumers. After two animation frames only a ref changes, so the committed styles and context still say settling is disabled until an unrelated render. The configured settle setting should be restored when the hold expires.
- evidence: read
- severity: low
- fix: src/react/useSettle.ts
- size: function
- cause: frame callback clears a ref without publishing the change
- confidence: sure

## A viewport element replaced by a child can leave layout measured against a detached node
- where: src/react/useContainerLayout.ts:104 (useElementBinding)
- scenario: A custom host calls useContainerLayout with a ref it forwards to a child component. The child replaces its measured div with a section when its own local state changes. The ref now points to the section, but the hook owner's layout effect does not run on a child-only update. ResizeObserver stays on the detached div until the owner happens to render, so the replacement's dimensions do not reliably reach layout.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: design
- cause: rebinding depends on the ref owner's commits
- confidence: sure

## Zoomed scroll containers can leave negative-coordinate content unreachable
- where: src/react/useContainerLayout.ts:409 (scrollExtentStyle)
- scenario: Put an unclipped desktop Container inside an overflow:auto wrapper with scrollRef, view={{ x: 0, y: 0, scale: 2 }} and a window at x=-100. Layout reports 100px of left overflow. The helper adds a 100px margin outside the transformed box, while the window draws 200 CSS pixels left of its origin. Even at scrollLeft=0 the first 100 pixels of the window lie before the scrollable origin. The gutter should cover the negative extent after the view is applied.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: overflow gutter uses layout pixels outside the view transform
- confidence: sure

## A release from a descendant layout effect can run the previous gesture commit
- where: src/react/useGesture.ts:20 (useGesture)
- scenario: A component passes a gesture to a child that releases an armed target from a layout effect when a dialog confirms. The same render updates the parent's commit callback to use the confirmed values. The child's layout effect runs before useGesture's layout effect, so release invokes the previous callback with stale values even though the confirming render committed.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: line
- cause: committed options are published after descendant layout effects
- confidence: sure

## An outer hold source suppresses text selection on an inner grip with scrolling enabled
- where: src/react/styles.css:143 (hold source rules)
- scenario: Inside a reorder:'handle' pane with touchScroll:'hold', nest another reorder:'handle' pane with touchScroll:true and a labeled grip. The inner grip inherits the outer hold policy through the unbounded descendant selector, which directly applies user-select:none and disables the touch callout there. Its own source leaves touch to the page, so its grip should retain normal text interaction.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: function
- cause: hold selector crosses nested reorder boundaries
- confidence: sure

## A workspace root's stylesheet minimum size can override zoom
- where: src/react/styles.css:181 (zoomed workspace root rule)
- scenario: Give a sidebar WorkspaceRoot a class with min-width: 320px so it stays usable in the host's normal layout. Zoom it in a 280px-wide workspace. The zoom rule clears width and max-width but leaves min-width, so the zoomed root is at least 320px wide and extends past the workspace instead of fitting it. The equivalent inline minWidth is stripped by WorkspaceRoot.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: line
- cause: zoom rule clears maximum sizes but leaves minimum sizes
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
