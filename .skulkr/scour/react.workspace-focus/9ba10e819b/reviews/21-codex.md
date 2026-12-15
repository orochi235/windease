## A DOM binding never starts if its ref fills on a child-only commit
- where: src/react/useContainerLayout.ts:131 (useElementBinding)
- scenario: A component calls useContainerLayout with a viewport ref and gives it to a child that initially renders null and shows its measured div after its own data loads. The layout effect sees null on the first commit and installs no observer. The child's local update fills the ref without rendering the hook owner, so the host never measures the viewport and placed children stay absent until an unrelated owner render.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: only an already-bound element can trigger discovery outside the owner's commits
- confidence: sure

## An inherited RTL direction can trigger scroll compensation for a consumer-owned margin
- where: src/react/useContainerLayout.ts:582 (useOverflowExtent)
- scenario: Render a desktop in an RTL scroller, with style={{ direction: 'inherit', marginInlineEnd: 24 }} on the container. A window moves past the left edge. The authored logical margin owns the physical left edge in computed RTL, but the hook treats the literal 'inherit' as LTR and generates a left overflow margin. useOverflowOrigin then shifts the scroller to compensate for a leading margin that the consumer already controls.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unresolved inline CSS takes precedence over computed writing axes
- confidence: sure

## Zooming out drops the container's flex and grid item placement styles
- where: src/react/useContainerLayout.ts:621 (zoomedScrollFrame)
- scenario: Put a scrollable Container in a flex scroller with a sibling and set style={{ order: -1, alignSelf: 'center' }} on the Container. At scale 1 the actual container box is the flex item through the display:contents frame. At scale 0.8 the frame becomes the flex item, while order and alignSelf stay on the absolute inner box. The container moves back to its DOM order and loses its alignment when zoom alone changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the clipped frame takes over layout participation with only the original box's margins
- confidence: sure

## Workspace zoom can stay positioned relative to its old grid cell
- where: src/react/styles.css:188 (.windease-workspace-root[data-workspace-state="zoomed"])
- scenario: Use a Workspace as a positioned CSS grid and assign a WorkspaceRoot to the second column with a consumer rule such as .desktop .editor { grid-area: editor } loaded after the library stylesheet. That rule wins over the zoom reset at equal specificity. The zoomed root is absolutely positioned with workspace-sized dimensions but a containing block based on the named grid area, so it starts at the old column and overhangs instead of filling the workspace.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: line
- cause: the grid placement reset has lower cascade priority than host placement
- confidence: sure

## The zoom-out scroll frame clips content inside a bordered container
- where: src/react/useContainerLayout.ts:631 (zoomedScrollFrame)
- scenario: Give a scrollable Container a 300px fixed viewport and a 10px border, then show a desktop window whose right edge is at layout x=800 at scale 0.5. Its absolute positioning starts inside the border, so the rendered edge is at x=405. The clip frame ends at x=400 because it counts only the layout viewport and overflow. The last five pixels of the window remain clipped at maximum scroll.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: clipped footprint omits the layout box's border offset
- confidence: sure

## An imperative promotion can strand children already waiting for a locked parent
- where: src/react/useNodeBinding.ts:368 (useNodeBinding)
- scenario: An arrange-locked Panel gains a container prop and nested Panels, so its children enter the pending-parent path. The host then promotes the parent using store.ensureContainer with force, an override documented for imperative hosts. The children have registered no container.added listener because they are on their first attempt. The parent's next insertion effect sees a container already present, skips ready and clears pendingContainers. On a child layout pass the child can now throw the missing-parent error even though that parent is a container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial parent waiters are woken only by promotion performed in the binding itself
- confidence: sure

## Removing an outer preset can bypass a nested preset's rehome
- where: src/react/useNodeBinding.ts:353 (useNodeBinding)
- scenario: Mount a Zone inside another Zone, give the inner Zone a rehome target that stays mounted, and drag an imperative window into the inner Zone. Remove the outer Zone from JSX. Its insertion cleanup unregisters the outer node and cascade-destroys the inner subtree before the inner binding runs its cleanup. The inner cleanup finds no node and the dragged window has been destroyed instead of moving to the inner Zone's rehome target.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: ancestor binding teardown destroys nested store nodes before their rehome can run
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

