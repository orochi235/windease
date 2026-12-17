## Importing the core reads browser storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import the core in a browser with no environment or runtime trace override → module initialization checks window and reads localStorage. The core boundary requires browser access to live in an adapter.
- evidence: read
- severity: low
- fix: src/index.ts and a trace DOM adapter
- size: function
- cause: browser trace discovery in a core module
- confidence: sure

## A responsive workspace seam can render on the new axis and still dispatch to the old one
- where: src/workspace.ts:81 (seamId)
- scenario: Declare an x seam and a y seam for the same ordered roots, which sit side by side on a wide frame and stack on a narrow one. At the narrow width only the y seam has cross-axis overlap and renders. Both declarations have the same ID, so drag and bury lookup select the first x declaration and reject the visible y handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam identity omits the axis
- confidence: sure

## A zero-width pane loses its resize handle when neighboring frames supply clips
- where: src/workspace.ts:341 (workspaceAffordanceClip)
- scenario: Give a left pane a zero minimum and constrain each pane's clip to its own frame. After dragging the left pane to zero width, its visible edge still meets its neighbor at the seam. The zero-width clip disables the gap bridge and the intersection removes the handle, so the user cannot drag the pane open or finish an armed hide after remeasurement. With the same boxes and no explicit clips, the handle remains usable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positionable zero-width edge treated as a fully clipped pane
- confidence: sure

## Nested 3D transforms lose cross-axis terms before projection
- where: src/view-dom.ts:246 (linearTransform)
- scenario: Place a layout box under a preserve-3d parent rotated around X and rotate the box around Y, both by 45 degrees. The child's layout X creates depth that the parent's rotation maps into viewport Y. Multiplying just the two upper-left 2D matrices drops that term. The axis-aligned branch then stretches by the measured bounding box and returns wrong content coordinates for a pointer on the box.
- evidence: read
- severity: low
- fix:
- size: design
- cause: transforms flattened before composing across a 3D context
- confidence: sure

## Workspace keeps a destroyed root placed
- where: src/workspace.ts:520 (arrangeWorkspace)
- scenario: Destroy a registered root through its lifecycle machine while its WorkspaceRoot stays mounted, as the store's lifecycle-departure tests do for roots. The node enters destroyed, but arrangement reports placed and the React wrapper keeps showing its contents. The destroyed root should stop occupying a shown slot.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: root presentation checks only the hidden lifecycle state
- confidence: sure

## Reveal handles can extend past the pane they are drawn on
- where: src/workspace.ts:460 (revealAffordance)
- scenario: A visible 12px rail borders a hidden root, and the host sets seamSize to 20px for easier grabbing. The reveal band extends 8px beyond the rail, including when clips are omitted and the documented clip is the whole rail. The handle can cover adjacent content outside its visible anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reveal thickness is independent of anchor extent
- confidence: sure

## Captured store state omits pending publication for unregistered IDs
- where: src/test-utils/store-state.ts:38 (captureStoreState)
- scenario: In a store with a throttle notify window, publish a node and unregister it before the next flush. The node is absent from nodesTruth while the publisher still has a pending deletion. The capture includes the stale published node but drops its getPending value, so a rollback assertion cannot detect a change to that publication episode.
- evidence: read
- severity: low
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: pending entries enumerated from the truth node map
- confidence: sure

## Fixed descendants can be measured as escaping a preserve-3d containing block
- where: src/view-dom.ts:44 (establishesPositionedBlock)
- scenario: A workspace root uses position: fixed inside a transformable frame with transform-style: preserve-3d and overflow: hidden. The frame establishes its containing block, but the predicate returns false when the listed properties are unset. Workspace measurement skips the frame's overflow clip and can leave a resize handle accessible where the pane is clipped.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preserve-3d omitted from containing-block detection
- confidence: likely

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 8 findings, files read: 7 -->
