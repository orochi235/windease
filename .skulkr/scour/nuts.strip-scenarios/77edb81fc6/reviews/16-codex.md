## The preferred-size cap fixture yields the same layout when the preferred size is dropped
- where: src/nuts/strip-scenarios/pathological.ts:65 (PATHOLOGICAL)
- scenario: Lay out max-below-preferred in its 1000px row. Capping the sidebar's 400px preferred width at 300px produces widths of 300px and 700px. If the strategy drops preferredSize, the two fill panes would start at 500px each, so the sidebar still caps at 300px and the main pane still gets 700px. This fixture should distinguish the preferred-size path from the fill path. In a 500px row those paths would produce 300px/200px and 250px/250px respectively.
- evidence: read
- severity: low
- size: line
- cause: fill allocation independently reaches the same cap
- confidence: sure

## Merging a recursively split Blender area leaves the survivor protected from further merges
- where: src/nuts/strip-scenarios/presets/blender.ts:24 (blenderSplits)
- scenario: Load blender-recursive-split and remove area-10 through the store, as the seam's destroy action would after a merge. Area-9 is now the only editor in split-9, but its wrapper stays in the parent row with destroy locked. A subsequent merge toward that wrapper still treats it as a subdivided neighbor and refuses to bury it. The remaining editor should be eligible for a merge once it occupies the whole former split.
- evidence: read
- severity: low
- size: design
- cause: permanent destroy lock on a split wrapper whose child count can fall to one
- confidence: sure

## Blender keeps reserving two header heights after the Outliner is merged away
- where: src/nuts/strip-scenarios/presets/blender.ts:85 (BLENDER_PRESETS)
- scenario: Open blender-layout-workspace and drag the Outliner seam upward past the bury threshold. Properties expands into the Outliner's space. Next drag the Timeline's upper seam upward. The main row still stops at 54px, even though Properties and the 3D Viewport now sit side by side and need only one 26px header height. The stale floor costs the Timeline 28px of reachable travel.
- evidence: read
- severity: low
- size: design
- cause: fixed aggregate floor based on the initial child count
- confidence: sure

## Files read

src/nuts/strip-scenarios/helpers.ts
src/nuts/strip-scenarios/index.ts
src/nuts/strip-scenarios/pathological.ts
src/nuts/strip-scenarios/presets/acme.ts
src/nuts/strip-scenarios/presets/blender.ts
src/nuts/strip-scenarios/presets/bloomberg.ts
src/nuts/strip-scenarios/presets/emacs.ts
src/nuts/strip-scenarios/presets/firefox.ts
src/nuts/strip-scenarios/presets/index.ts
src/nuts/strip-scenarios/presets/obsidian.ts
src/nuts/strip-scenarios/presets/photoshop.ts
src/nuts/strip-scenarios/presets/slack.ts
src/nuts/strip-scenarios/presets/tmux.ts
src/nuts/strip-scenarios/presets/vscode.ts
src/nuts/strip-scenarios/presets/xcode.ts

<!-- done: 3 findings, files read: 15 -->
