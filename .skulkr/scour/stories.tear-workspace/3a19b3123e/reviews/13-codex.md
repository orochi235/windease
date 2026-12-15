## Inactive tabs point assistive technology at the active tab's content
- where: src/react/stories/TearOut.stories.tsx:214 (PanelStack)
- scenario: Open Tear out with Layers selected and inspect Channels or Paths. Each tab's aria-controls resolves to the visible Layers tabpanel, whose aria-labelledby points back to Layers. Selecting Channels retargets all three tabs to Channels by reusing the same panel ID. Each tab should identify its own panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one shared panel ID
- confidence: sure

## Sequential keyboard focus skips the selected tab's body
- where: src/react/stories/TearOut.stories.tsx:152 (PanelStack)
- scenario: Tab to Layers, select Channels with ArrowRight, then press Tab. The Channels tabpanel contains only text and has no tab stop. Its positioned Container wrapper also has tabIndex -1 because the story has no focus binding or focused store node. Focus leaves the widget without visiting the selected panel. The active text-only panel should be reachable just after its tab strip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: text-only tabpanel has no tab stop
- confidence: sure

## A drop outside the worktree row can move a panel into a clipped column
- where: src/react/stories/Workspace.stories.tsx:308 (WorktreeColumn)
- scenario: On a desktop wide enough to have room beside the 800px row, add six worktrees. With the row scrolled to the start, the later columns extend beyond its horizontal clipping edge. Drag Editor to the blank area immediately right of the row at panel height. Each Container registers its full DOM rectangle because the row is never passed as scrollRef, so the drag engine can accept the drop into an invisible column. A clipped region should not accept the drop. The same missing scroll binding leaves touch drags unable to bring distant columns into view at the edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: worktree scroll viewport omitted from drop registration
- confidence: sure

## The scroll motif floats above the advertised ground line
- where: src/react/stories/board-art.ts:252 (MOTIFS.scroll)
- scenario: The generator can produce an Ashen Covenant, which uses the scroll motif. Its bottommost point is y=88, so the SVG shows a 12-unit gap above the y=100 baseline that the module promises every motif will sit on. The scroll should sit on the common baseline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: path coordinates stop short of the common baseline
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
<!-- done: 4 findings, files read: 4 -->
