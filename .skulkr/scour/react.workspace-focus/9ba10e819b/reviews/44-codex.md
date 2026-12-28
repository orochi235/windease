## Sibling-driven CSS changes leave a fitted pane's footprint stale
- where: src/react/stylesheet-watch.ts:96 (watchComputedStyle)
- scenario: Give a fitted pane in a fixed-size flex row a different margin through an adjacent sibling's class. Toggle that class without changing either sibling's border-box size or the row's size. The observer sees neither an ancestor attribute change nor a stylesheet change, so the inline footprint keeps overriding the pane's new margin.
- evidence: read
- severity: medium
- fix: src/react/zoomed-footprint.ts
- size: design
- cause: computed-style invalidation misses sibling attributes
- confidence: sure

## A remounted preset can be rejected as a duplicate while rehome teardown is pending
- where: src/react/useNodeBinding.ts:555 (useNodeBinding)
- scenario: Mount a Zone with rehome and a separately rendered Panel whose explicit parentId is that Zone. Change the Zone's React key while preserving its node ID. Teardown is queued to distinguish separately mounted panes from panes deleted in the same commit. The replacement waits for the old owner, then throws a duplicate-ID error in its layout effect before that queued teardown can release the ID.
- evidence: read
- severity: medium
- size: function
- cause: duplicate validation runs before deferred owner teardown
- confidence: sure

## Keyboard reveal misses a pane made visible by a data attribute
- where: src/react/reveal-focus.ts:20 (ELIGIBILITY)
- scenario: A revealed pane mounts with CSS hiding it until async content marks its existing wrapper data-ready. The readiness update only changes the attribute, with no store notification, child-list change, resize or stylesheet edit. The handoff never retries and expires with the now-visible pane unfocused.
- evidence: read
- severity: medium
- size: line
- cause: fixed attribute filter excludes authored CSS state attributes
- confidence: sure

## A zoomed-out container suppresses unrelated CSS transitions
- where: src/react/zoomed-footprint.ts:213 (holdTransitions)
- scenario: Give a scroll-bound Container a scale below one and style it with transition: all 200ms. Change its opacity while it stays zoomed out. The footprint overlay has replaced all with transform, so opacity jumps immediately for the duration of zoom rather than transitioning.
- evidence: read
- severity: low
- size: function
- cause: transition overlay replaces all with transform
- confidence: sure

## A reveal can focus the same-ID pane in a different workspace
- where: src/react/reveal-focus.ts:243 (revealAndFocus)
- scenario: Nest an independent workspace and Store ahead of a container in an outer workspace. Both stores use the same panel ID, and the outer container has no FocusProvider. Reveal the outer panel by keyboard while its chrome is still mounting. The workspace-wide search accepts the already visible inner panel, sets focus in the outer store, and moves the DOM caret into the inner workspace. The outer panel mounts after the request has ended.
- evidence: read
- severity: medium
- size: function
- cause: unbound wrapper lookup accepts a matching ID from a nested workspace
- confidence: sure

## A workspace seam stays interactive outside a rounded clipping shape
- where: src/react/workspace-measure.ts:315 (measure)
- scenario: In a 400px by 300px frame containing two adjacent workspace roots, set clip-path to circle(100px at 200px 150px) and put the seam at x=280. The circle exposes the seam only around y=90 through 210, but the separately rendered handle and its hit area extend from y=50 through 250 because the code intersects the circle's bounding rectangle.
- evidence: read
- severity: medium
- fix: src/react/workspace-clip-path.ts, src/react/Workspace.tsx, src/workspace.ts
- size: design
- cause: rectangular clip bounds discard the shape at the seam
- confidence: sure

## A workspace seam ignores an SVG clip-path reference
- where: src/react/workspace-clip-path.ts:123 (clipPathBounds)
- scenario: Clip a frame around both workspace roots to its top 90px using clip-path: url(#frame-clip) and an inline SVG clipPath with a rectangle. The roots are visibly clipped, but their workspace seam outside the frame remains drawn and draggable at full height because the URL is discarded and no shape reaches measurement.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: design
- cause: clip-path URL references have no geometry resolver
- confidence: sure

## Updating a fitted pane's transition repeatedly retains obsolete inline style records
- where: src/react/zoomed-footprint.ts:213 (holdTransitions)
- scenario: Keep a scroll-bound Container zoomed out and alternate its React style.transitionProperty between width and height, with a nonzero transitionDuration. React replaces the inline overlay on each update, so settle adds a new saved declaration every time. Old declarations stay in the array until zoom ends or the pane unmounts, even though React already superseded them.
- evidence: read
- severity: low
- size: function
- cause: transition overlay stacks replacements without dropping superseded entries
- confidence: sure

## Keyboard reveal expires while waiting for a CSS visibility transition

- where: src/react/reveal-focus.ts:174 (track)
- scenario: Keep a newly revealed pane mounted at its final size and use a class change with a short transition delay on visibility to show it. The class mutation retries while visibility is still hidden. When the delay elapses, the pane becomes visible without a further mutation or resize, so the focus handoff expires.
- evidence: read
- severity: medium
- size: function
- cause: focus handoff does not observe CSS transition progress or completion
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-clip-path.ts
src/react/workspace-measure.ts
src/react/zoomed-footprint.ts

<!-- done: 9 findings, files read: 13 -->
