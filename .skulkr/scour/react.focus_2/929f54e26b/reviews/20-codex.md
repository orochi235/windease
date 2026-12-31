## A pane keeps its old tab stop and geometry when a selector depends on a sibling's contents
- where: src/react/focus/surroundings.ts:16 (watchSurroundings)
- scenario: A toolbar preceding the focus root controls pane A with `.toolbar:has(.editing) + .windease-focus-root [data-node="a"] { visibility: hidden }`. A toolbar button gains the editing class through a toolbar-only update. The toolbar itself does not change attributes, the button is outside the observed subtree, and visibility does not resize the box. Pane A retains the tab stop and its old geometry until an unrelated refresh, although CSS already hid it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: attribute-only observation of sibling elements
- confidence: sure

## A viewport-fixed placement is published relative to its container
- where: src/react/focus/placement-scroll.ts:74 (placementScroll)
- scenario: An overlay renderer draws the placement at `left: 10px; top: 15px` with `position: fixed` under a regular untransformed shell at screen (100, 200). No ancestor establishes a fixed containing block, so the slot is at screen (10, 15). The ancestor walk supplies no basis and publication falls back to the shell frame, reporting (110, 215) before page scroll and scoring navigation from the wrong position.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: viewport containing block treated as an absent projection basis
- confidence: sure

## A duplicate renderer can keep a pane's rectangle suppressed after the preferred view stops drawing it
- where: src/react/focus/useFlowGeometry.ts:164 (useFlowGeometry)
- scenario: Two mounted views show a flow group G. The preferred view renders G through a boxless marker with visible descendants, while the other view has a measurable G wrapper. The preferred share claims G without publishing a rectangle, which blocks the other view. Hide G in the preferred view while leaving another drawn child there. Its rank stays at 2 and it deletes no rectangle, so the alternate view is never asked to publish G's now-eligible rectangle. The measured copy stays absent from directional scoring until a separate refresh.
- evidence: read
- severity: medium
- fix: src/react/focus/geometry-owner.ts, src/react/focus/usePublishGeometry.ts
- size: design
- cause: refresh keyed to container rank and rectangle removal rather than per-pane supply changes
- confidence: sure

## Flow pane rectangles keep their old positions after an adjacent toolbar finishes animating
- where: src/react/focus/useFlowGeometry.ts:233 (useFlowGeometry)
- scenario: Above a fixed-size flow container, a sibling toolbar finishes a CSS height animation and pushes the container and its pane boxes down by 40 pixels. The common parent has a fixed height, the measured boxes keep their sizes, and the animation changes no DOM attributes. The registered shell watcher ignores animation events from the sibling, so published geometry retains the old y positions even after the animation ends. Directional navigation against an unaffected root then scores the moved pane from the wrong position.
- evidence: read
- severity: low
- fix: src/react/focus/geometry-watch.ts
- size: function
- cause: CSS effect filter excludes siblings that shift the measured shell
- confidence: sure

## A container query inside an overlay can hide a pane without updating focus visibility
- where: src/react/focus/visibility-watch.ts:30 (sizedAncestors)
- scenario: A placed Container overlay draws a pane using its own `data-node` wrapper inside a CSS size-query container. An adjacent image finishes loading, so a grid track shrinks that query container while the outer Container stays the same size. The query sets `visibility: hidden` on the pane. The overlay marker has no preset scope registration, so its query container is absent from the resize targets. No DOM mutation or pane resize reports the change, leaving the tab stop and cached placement eligibility stale until another refresh.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts, src/react/container/store.tsx
- size: design
- cause: resize targets omit query ancestors of unregistered overlay panes
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/surroundings.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 6 -->
