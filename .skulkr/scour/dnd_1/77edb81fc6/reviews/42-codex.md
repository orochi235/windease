## Collapse policies see the dragged pane's old placement during admission
- where: src/dnd/DragEngine/accept/prospective.ts:69 (prospectiveItems)
- scenario: A destination contains an empty rail whose collapse policy reads the arriving pane through getNode and uses its grid cell to decide whether to take space. Drop a pane onto a cell in that grid. The projected pane gets its new parent, but getNode still exposes the source cell or no cell. The returned layout item gets the new cell only after the collapse query, so a single admission check can see the new cell and the rail extent computed for the old cell. The committed layout sees the new cell in both places.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse projection built before arrival placement is resolved
- confidence: sure

## A float hook can commit a tear placement that admission would reject
- where: src/dnd/DragEngine/accept/check.ts:114 (checkAccept)
- scenario: A floating container directly holds a one-tab stack that stays mounted when empty. The collapse policy assigns that stack an extent of 20px when empty. A custom float hook writes x from the stack's collapse extent, falling back to 150px, and the destination's accept policy allows the tear only at x >= 100px. Admission calls the float hook while the stack still contains its tab, so x is 150px. The committed move removes the tab from the stack before its float metadata callback runs. That callback reads the now-empty stack, recalculates x as 20px, and writes it without checking the policy against that placement.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: float admission uses resident records from before the source leaves
- confidence: sure

## A CSS-hidden upper registration masks the visible drop surface for the same node
- where: src/dnd/DragController.ts:408 (registerDropTarget)
- scenario: Register desktop and mobile elements for the same container and use a media query with display:none to hide the mobile element. If the mobile registration is last, its connected element still passes the visibility check. It replaces the desktop layer's geometry with a zero-sized rect, so the desktop surface no longer accepts hits. The upper registration should yield while its element has no rendered box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layer availability checks visibility but misses display suppression
- confidence: sure

## Tear sizing counts tabs filtered out of the mounted stack
- where: src/dnd/DragEngine/commit/tear.ts:124 (tearSizeReader)
- scenario: Mount a ContainerHost for a tear-enabled stacked-tab stack and use its includeChild option to omit one lifecycle-visible pane. With a 300px viewport, three store children and 30px tab bars, the rendered two-tab stack has a 240px body. Tearing one of the displayed tabs reads all three store children and floats it at 210px instead. The cache also has no input for a change in which children the host includes.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: tear size reconstructs layout from unfiltered store children
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 4 findings, files read: 8 -->
