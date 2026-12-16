## Gesture commit accepts an async callback that can edit after cancellation
- where: src/gesture.ts:18 (GestureOptions.commit)
- scenario: A TypeScript host supplies `commit: async (target) => { await save(target); store.setMeta(target, { saved: true }); }`. The callback satisfies the declared void return, starts saving, and release throws and ends as a cancellation. The continuation can still write the edit after the undo transaction has closed. The synchronous-only commit contract should reject this callback at the type boundary.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback typing accepts promise-returning functions
- confidence: sure

## A disarm callback can start a gesture before the previous gesture runs its cleanup
- where: src/gesture.ts:235 (Gesture.end)
- scenario: A host queues the next keyboard gesture from `onArm(null)` by calling `begin()` and arming it. An `onEnd` callback that clears the host's current target or removes its release handlers then runs for the previous gesture and clears the new gesture's resources. The new gesture remains active without its host state or handlers. The previous gesture's cleanup should finish before a replacement can start from disarm.
- evidence: read
- severity: low
- size: function
- cause: gesture becomes restartable before end hooks finish
- confidence: sure

## A split preview can select a different stack tab from the committed split
- where: src/layout-node-adapter.ts:472 (runStrategyWithOptions)
- scenario: Lay out a stack ordered [target, source, next] with source active and `fallback: 'next'`. Preview splitting source onto target at the start edge. The projected outer items omit source but keep its activeId, so stackStrategy chooses the first item and previews the two halves in the body. On commit source moves out first, and the store selects next as the nearest surviving tab after source. The split wrapper is withheld. The preview should apply the same tab selection as the wrap.
- evidence: read
- severity: medium
- size: function
- cause: split projection skips stack departure selection
- confidence: sure

## Splitting onto a rotated floated pane previews the wrong outer size
- where: src/layout-node-adapter.ts:270 (projectDropChildren)
- scenario: Tear a pane with `hints.turn: 90` into a desktop with an explicit tear size of 240 by 100 pixels, then preview splitting another pane onto it. Desktop uses the tear size. The split preview converts the preferred size to a 100 by 240 footprint and drops the turn, so the float record no longer matches the preferred size and the preview uses the rotated dimensions. The committed wrapper gets the unrotated tear size from prepareFloatWrap and occupies 240 by 100.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: preview substitutes generic sizing hints for the float wrapper's outer size
- confidence: sure

## The headless preview can insert a child excluded by its filter
- where: src/layout-node-adapter.ts:455 (runStrategyWithOptions)
- scenario: Call runStrategyForContainer for a view that includes only panel nodes and preview the arrival of a group from another container. The includeChild check rejects an excluded incumbent but skips the same check for incoming nodes, then synthesizes and splices in the group. A strip gives the excluded group space and shrinks the visible panels until the commit. ContainerHost rejects the same incoming preview, and the ordinary projection after commit excludes the group.
- evidence: read
- severity: low
- size: line
- cause: preview filter is gated on source membership in the destination
- confidence: sure

## A floated source previews its tear size inside an ordinary split
- where: src/layout-node-adapter.ts:623 (runStrategyWithOptions)
- scenario: Tear a pane with an 80px preferred width into a desktop at 220px, then drag it onto an unsized 400px pane to split horizontally without drop.wrap. The preview assigns the source 220px and leaves 180px for the target. SplitInto's float cleanup restores the source's 80px preferred width, so the committed strip leaves 320px for the target. The ghost and seam jump at release.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: only the target receives docked sizing hints in the ordinary split projection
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

<!-- done: 6 findings, files read: 13 -->
