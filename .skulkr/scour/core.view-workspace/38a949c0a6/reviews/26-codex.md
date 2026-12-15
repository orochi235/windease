## Importing core reads browser storage
- where: src/trace.ts:127 (readInitialConfig)
- scenario: Import core in a browser without a trace environment setting → module initialization inspects window and reads localStorage before any adapter is mounted. Core must leave browser reads to adapters.
- evidence: read
- severity: low
- fix: src/index.ts, src/trace-dom.ts
- size: function
- cause: browser configuration embedded in core initialization
- confidence: sure

## Restoring an emit spy silently disconnects active event recorders
- where: src/test-utils/record-events.ts:36 (recordEvents)
- scenario: As in the spy-first sequence in src/test-utils/record-events.test.ts, spy on emit, start a recorder, and restore the spy. Register a node before starting another recorder → the active recorder misses the event because restore reinstates the prototype method. The recorder contract keeps recording until stop.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: design
- cause: capture hook is installed on the spied method
- confidence: sure

## A workspace seam cannot recover after dragging a visible pane to zero
- where: src/workspace.ts:306 (constrainSeam)
- scenario: With two visible roots, no minimum width, and a 200px sidebar sized by a horizontal seam, drag left by 200px. The store writes 0 and the host measures the sidebar at 0px. Arrangement drops the handle and dispatch rejects a reverse drag, stranding the sidebar at zero. The same check rejects bury on release at a measured zero-width floor even though the seam allowed dragging there. A zero floor reached by the seam needs a usable edge for reopening or committing the hide.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: zero size written by the seam is treated as a clipped measurement
- confidence: sure

## Horizontal and vertical workspace seams for the same roots share an ID
- where: src/workspace.ts:81 (seamId)
- scenario: A host with overlapping floating roots declares an x seam and y seam between the same ordered pair to resize two axes. Both have positive cross overlap and distinct geometry, but both IDs match the first entry. Drag the second handle and its dy is ignored or its dx changes width. Each drawn handle must dispatch to its own seam.
- evidence: read
- severity: low
- fix:
- size: function
- cause: seam identity omits axis
- confidence: sure

## Flow previews and workspace handles get enlarged bounds under rotation
- where: src/view-dom.ts:365 (contentRectMapper)
- scenario: Rotate an ancestor of a workspace or a flow container by 45 degrees. A 100px square child comes back from getBoundingClientRect as a roughly 141px square. The mapper applies the inverse to that square and bounds it again, producing 200px square in local space. Workspace measurements and the flow split preview use those inflated dimensions and shifted origins. For a child aligned in the container, the adapter needs its actual corners or equivalent local geometry.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/Container.tsx
- size: design
- cause: inverse transform applied to an already flattened bounding box
- confidence: sure

## Nested preserved 3D transforms lose depth before the next ancestor transform
- where: src/view-dom.ts:202 (linearTransform)
- scenario: A host puts a drop container at rotateY(45deg) under a parent with transform-style: preserve-3d and rotateY(-45deg), and a grandparent with a Z rotation. The Y rotations should cancel before the final projection, but the code multiplies their projected XY blocks, compressing the local X axis by 0.5. The bounding-box correction scales screen X and Y rows and cannot recover the orientation of a rectangular box under the final rotation. Grid cell picking and focus geometry can use the wrong frame.
- evidence: read
- severity: low
- fix:
- size: design
- cause: each ancestor transform is flattened to two dimensions before composition
- confidence: sure

## The first fit report rounds fractional frame dimensions
- where: src/view-dom.ts:343 (observeFit)
- scenario: Fit a 300px designed viewport into a 300.5px-wide flex or grid frame in width mode. The synchronous callback divides an integer clientWidth by 300, while the initial ResizeObserver report uses 300.5. A stationary frame can get two different views, and the rounded view persists if observation is unavailable. The initial measurement should use the same fractional content-box dimensions as subsequent reports.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synchronous measurement uses rounded client dimensions
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts
<!-- done: 7 findings, files read: 6 -->
