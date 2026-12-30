## Pointer-aware layouts can react inside a hidden content subtree
- where: src/clip-box.ts:62 (clipsAway)
- scenario: A host sets content-visibility: hidden on an ancestor of a pointer-aware container. If the container has measurable bounds, a point inside both boxes passes because hidden is treated as ordinary paint containment. The pointer-aware layout should receive no pointer over the skipped content.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hidden subtree treated as a geometric clip
- confidence: likely

## Ancestor clipping reads the DOM from a core-path module
- where: src/clip-box.ts:97 (pointInVisibleBox)
- scenario: The container host's hit-test calls into src/clip-box.ts, which walks DOM ancestors, reads HTML box metrics and computed styles, and checks DOM constructors. Those reads belong in a DOM adapter under the specified core boundary.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts, src/dnd/DragController.ts, src/react/workspace-measure.ts, src/react/clip-box.test.ts
- size: function
- cause: DOM adapter code in the core path
- confidence: sure

## The config guide tells grid authors that strategy code never reads the shared keys
- where: src/container-config.ts:3 (ContainerConfigKeys documentation)
- scenario: A grid user changes drop.cell from true to 'displace' expecting only the drag target selection to change, as the shared-key comment says strategies never read these keys. Grid tiling and dimension calculation also read drop.cell and change how the grid lays out.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale description of shared config
- confidence: sure

## Cancel can undo an independent application resize of a controlled pane
- where: src/drag-log.ts:87 (watchAnswers)
- scenario: An onPlacementChange handler declines a proposed width of 108 for a pane at 100. Before the user cancels, the app applies a width of 120 through its controlled placement, for example when a toolbar selects a wider preset. The listener records 120 as the proposal's answer solely because the size key changed. putBack then restores 100 even though the app's independent update should stand.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: owner acknowledgement inferred from a key match
- confidence: sure

## A drag can leave store listeners installed after its placement owner goes away
- where: src/drag-log.ts:77 (watchAnswers)
- scenario: A mounted pane's onPlacementChange declines a seam proposal, then the host removes that callback while leaving the pane registered. The two answer listeners and the pending patch stay attached to the live store indefinitely if that placement key does not change. Cancel also leaves the original proposal pending if the owner declines the restoration.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: pending answer has no gesture or owner teardown
- confidence: sure

## Cancel can restore configuration into a replacement container
- where: src/drag-log.ts:442 (undoDrag)
- scenario: A custom seam host uses createDragLog and dispatchAffordance to resize a grid track, then replaces the grid under the same ID with a grid independently configured to the width the drag reached. Calling the documented restoreSeam with the capture and log skips the old panes by lifecycle but rewrites the new grid's track to the old grid's original width.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: container writes have no record identity
- confidence: sure

## Collapse policies can see pre-departure strategy state in a projected tree
- where: src/collapse.ts:207 (projectCollapseNodes)
- scenario: A floating wrapper in a row loses a child that had an explicit position in its state. A collapse policy deciding what to do with an empty sibling can inspect the parent's state with getNode. During departure projection the child's record and slot are removed, but the floating state's position remains available to the policy. On commit floating.depart detaches that entry, so a policy basing its extent on remaining floating positions can disagree with the committed layout.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: departure projection omits strategy state cleanup
- confidence: likely

## The projected survivor still belongs to its old parent in the pre-unsplit view
- where: src/drop-departure.ts:102 (beforePromotion)
- scenario: Move the sole pane out of an auto-pruning inner wrapper into its enclosing auto-unsplitting group. The wrapper prunes and the group promotes the pane. In the projected row before promotion, the group lists the arriving pane as its child, but looking up the pane still gives its old parentId, which names the removed wrapper. A collapse policy for an empty sibling of the group that reads those records sees a different tree from the actual unsplit.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: arrival membership missing from pre-promotion projection
- confidence: sure

## Files read

src/child-sort.ts
src/clip-box.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts

<!-- done: 8 findings, files read: 8 -->
