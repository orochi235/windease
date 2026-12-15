## A release can be swallowed before the window safety net hears it
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: Start a pointer gesture with the default watcher options, as CustomSeam does. Release over a widget whose pointerup handler stops propagation. The window's bubble listener never hears the release, so the gesture stays active and its window listeners stay installed. The safety net should see that pointer's release before descendant handlers can swallow it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bubble-phase fallback by default
- confidence: sure

## An auto-unsplit survivor can preview on the wrong page
- where: src/layout-node-adapter.ts:194 (projectDropChildren)
- scenario: On page 0 of an assigned-page container, drag one pane out of a two-pane auto-unsplit group into the enclosing container. The remaining pane has placement.page = 1 from its previous parent. The preview copies that page onto the group's projected replacement, which disappears from page 0. The actual unsplit clears the survivor's page before applying the group's placement. When the group had no explicit page, the survivor stays on page 0.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale page survives projected unsplit
- confidence: sure

## An insertion preview puts the incoming pane on the wrong side of a pin when its source group prunes
- where: src/layout-node-adapter.ts:219 (projectDropChildren)
- scenario: A strip holds an auto-pruning group G, pane A and pane P pinned at index 2. Drag G's sole child S to the end of the strip. The preview removes G and clamps P before appending S, drawing A, P, S. The drop inserts S with G still present, then prunes G and keeps P at index 2, drawing A, S, P.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview settles removal before insertion
- confidence: sure

## A split preview can put a pinned target on the opposite side of its pinned neighbor
- where: src/layout-node-adapter.ts:214 (projectDropChildren)
- scenario: A strip holds S, T and P in that order, with T pinned at index 1 and P pinned at index 2. Split S onto T. The preview removes S and asks for T at index 1, but P's old pin clamps to that same index and takes it first, drawing the split at index 0. The commit settles P's pin at index 1 and then explicitly gives that slot to the split wrapper, so the split lands at index 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tests raw pin collision before index clamping
- confidence: sure

## An insertion preview can promise a destination that the drop dissolves
- where: src/layout-node-adapter.ts:148 (previewDeparture)
- scenario: A nested auto-unsplit strip D contains only an auto-pruning group G, which contains pane S. Drag S from G into D as a sibling of G. The preview removes G and draws S inside D because its departure walk stops at the destination. The drop inserts S, prunes G, then sees that D now has one child and unsplits it too. S ends up in D's parent and D vanishes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: departure projection assumes the destination survives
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
src/layout-node-adapter.ts

<!-- done: 5 findings, files read: 12 -->
