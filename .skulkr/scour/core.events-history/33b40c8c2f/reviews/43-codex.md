## Gesture accepts async commits that can write after a canceled release
- where: src/gesture.ts:20 (GestureOptions.commit), src/gesture.ts:188 (Gesture.release)
- scenario: A host supplies an async commit that awaits its save hook before editing the store. The callback type accepts it. Release invokes it, rejects the promise result as an invalid callback and ends the gesture as canceled. The continuation still edits the store after release and after the optional undo transaction has closed. The callback type should reject this integration, as the history restore and gesture transaction callback types already do.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts and any commit adapters whose return types need to follow the signature
- size: design
- cause: void callback accepts promise-returning functions
- confidence: sure

## A stale active tab ID makes the drop preview skip the stack's departure fallback
- where: src/layout-node-adapter.ts:540 (runStrategyWithOptions)
- scenario: A stack with fallback 'next' contains an active-by-default auto-pruning group, a tab pinned at index 1, and a trailing tab. Drag the group's only child into the stack at visible seam 1, as in layout-node-adapter.preview.test.ts. If activeId names a missing tab, the stack still displays the group. The committed move removes that group and selects the pinned tab. The preview treats the missing ID as the departing tab, skips fallback, and displays the incoming child in the vacated first slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: configured active ID takes precedence without checking visibility
- confidence: sure

## The headless layout helper previews arrivals excluded by its child filter
- where: src/layout-node-adapter.ts:455 (runStrategyWithOptions)
- scenario: Give a filtered layout a preview for visible pane X arriving from another parent and an includeChild predicate that excludes X by ID. The helper calls the predicate for incumbents but synthesizes and splices in X anyway, so the excluded pane occupies a slot and can shift the panes the caller draws. ContainerHost checks the same predicate against the incoming source before either preview path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview filter only checks same-parent moves
- confidence: sure

## A floated source keeps its tear size in the split preview after the commit would restore its docked size
- where: src/layout-node-adapter.ts:617 (runStrategyWithOptions)
- scenario: Tear a 90px-wide pane into a desktop at 240px, then drag it onto the edge of another pane to make a split with no drop.wrap. The preview passes the floated preferredSize to the inner strip. The committed split calls prepareFloatWrap for both panes and restores the source's 90px preferred width when it clears the float record. With a non-filling split, the dragged half therefore previews at 240px and lands at 90px.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/tear.ts
- size: function
- cause: float size restoration only applies to the onto pane in split projection
- confidence: sure

## The split preview rotates the outer dimensions of a positioned desktop window
- where: src/layout-node-adapter.ts:270 (projectDropChildren)
- scenario: In a desktop with a mounted host, position a window with preferred size 120 by 60 and hints.turn of 90 degrees. Desktop displays it at 120 by 60. Preview splitting its slot. The adapter applies the 60 by 120 replacement footprint, while splitInto uses the floating slot projection to carry a 120 by 60 preferred size onto the wrapper. The halves are drawn inside the wrong outer box until release.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: preview omits the floating wrapper's size override
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 5 findings, files read: 13 -->
