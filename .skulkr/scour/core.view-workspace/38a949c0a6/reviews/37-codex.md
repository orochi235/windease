## Importing the core reads browser storage
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import windease's core in a browser with no trace override → module initialization reads localStorage before the consumer configures tracing. The core boundary requires browser reads to live in an adapter.
- evidence: read
- severity: low
- fix: src/trace.ts, src/index.ts
- size: design
- cause: browser trace discovery in core initialization
- confidence: sure

## A transform on an ordinary inline ancestor can make drop hit-testing ignore a real clip
- where: src/view-dom.ts:44 (establishesPositionedBlock)
- scenario: Put an absolutely positioned drop target inside a static inline span with `transform: translateX(10px)`, inside an intervening overflow frame and an outer positioned block. The non-replaced inline span does not establish a containing block, but the helper says it does. DragController then treats the overflow frame as above the target's containing block and clips the target even where it actually escapes that frame.
- evidence: read
- severity: medium
- fix: src/view-dom.ts, src/dnd/DragController.ts, src/react/Workspace.tsx
- size: function
- cause: containing-block detection ignores box applicability
- confidence: sure

## Projective transforms give incorrect local pointer coordinates
- where: src/view-dom.ts:234 (linearTransform)
- scenario: Put a DOM drop target on a card tilted with `transform: perspective(600px) rotateY(35deg)`. The DOM matrix has a perspective term, so CSS pixels at opposite card edges have different screen gains. The adapter discards that term and fits a single affine gain to the bounding box. A drop preview or intent using layoutContentPointIn receives the wrong local coordinates inside the card.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: projective matrix reduced to its affine terms
- confidence: sure

## Two seam axes between the same endpoints share a dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: Use a staggered pair of overlapping floating root boxes and declare a horizontal and a vertical resize seam for that pair. Both have cross-axis overlap and both handles are emitted, but dispatchWorkspaceSeam and canCommitWorkspaceBury always select the first declaration. Dragging the second handle reads the first axis's delta and cannot resize the second axis.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/react/Workspace.tsx
- size: function
- cause: seam identity omits the axis
- confidence: sure

## A held workspace drag can switch which root it resizes
- where: src/workspace.ts:602 (dispatchWorkspaceSeam)
- scenario: While holding a sidebar seam, change the host's flex layout and change the same seam from `sizes: 'before'` to `sizes: 'after'`. The updated handle keeps its ID, kind and affected endpoints, so the React press check accepts it. The next move writes the other root's hints.size even though the press began on a seam sizing the original root.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: held seam identity omits the sized root
- confidence: sure

## One supplied clip can erase the handle over an otherwise visible CSS gap
- where: src/workspace.ts:330 (workspaceAffordanceClip)
- scenario: Arrange two roots at x=0–100 and x=120–300 with a seam between them. Supply a clip of x=0–300 for the first root and omit the second root's clip, as WorkspaceInput permits. Both facing edges remain visible, but the helper intersects the first root's unbounded clip with the second root's box and returns x=120–300. The handle centered at x=110 vanishes.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: gap detection uses clip extents instead of exposed root edges
- confidence: sure

## A narrow anchor can leave a reveal handle outside its root
- where: src/workspace.ts:461 (revealAffordance)
- scenario: Hide the root after a visible 20px rail and set seamSize to 32 for a larger grab target. With no explicit clip, the reveal starts 12px before the rail and occupies the entire 32px band, even though the handle is meant to lie over the neighbor's edge and can intercept controls alongside the rail.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: line
- cause: reveal thickness is not bounded by the anchor's extent
- confidence: sure

## SVG pointer coordinates subtract the root border twice
- where: src/view-dom.ts:368 (layoutPointIn)
- scenario: Register a root SVG with a 5px CSS border as a DOM drop target. Its screen CTM already places SVG coordinate (0, 0) inside the border. Transforming that screen point back yields (0, 0), then clientInsets subtracts another 5px and sends a negative coordinate to the drop logic. With a viewBox scale, the subtraction also mixes CSS and SVG units.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: CSS border correction reused for SVG viewport coordinates
- confidence: sure

## Store-state captures miss changes in pending turn order
- where: src/test-utils/store-state.ts:32 (captureStoreState)
- scenario: Build two otherwise identical stores with cards A and B registered in that order. Start the same timed turns in order A then B in one store and B then A in the other. The helper returns equal values because it looks up each turn in node order, but the next advancing tick emits turn.frame in the turning map's insertion order. A rollback that changes that order therefore passes the comparison.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.ts
- size: line
- cause: turn order replaced with node registration order
- confidence: sure

## Workspace dispatch can resize a root that its guard just locked
- where: src/workspace.ts:618 (dispatchWorkspaceSeam)
- scenario: A headless host passes a permits callback that locks the root's size while finishing another interaction and returns true for the handle identity. The dispatcher resolved the seam and checked locks before invoking that callback. It then writes hints.size through setHints, which allows ordinary imperative writes under lock.resize, so the drag still moves the newly locked root.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: function
- cause: mutating callback between seam validation and size write
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts
<!-- done: 10 findings, files read: 7 -->
