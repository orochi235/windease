## Gesture options accept async commits that continue after cancellation
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A custom drop gesture supplies `commit: async (target) => { await save(target); store.setMeta(target, { saved: true }); }`. This typechecks because the option returns void. Release starts the save, throws the synchronous-callback error, and ends the gesture as canceled. Once the save resolves, the store edit still runs outside the gesture's undo transaction. The option should reject an async commit at the call site, as HistoryController's restore signature does. The void return on undo.transact admits the same failure mode for async wrappers.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback types permit promise returns
- confidence: sure

## The default release watcher misses events stopped inside the window
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom host uses the exported watchRelease with default options as its release fallback. Pointer capture is lost and the user releases over a child widget whose pointerup handler stops propagation. The event never reaches the window's bubble listener, so the gesture and its release listeners stay active. The fallback should see the release in capture phase by default, as the built-in drag callers do explicitly.
- evidence: read
- severity: medium
- size: line
- cause: release fallback defaults to bubble phase
- confidence: sure

## A split preview puts an unpinned wrapper on the wrong side of a held slot
- where: src/layout-node-adapter.ts:263 (projectDropChildren)
- scenario: A strip has order [source, pinned, target, other], with pinned held at index 1. Split source into target along the strip's cross axis. The preview removes source and restores the pin, giving [target-as-wrapper, pinned, other]. The commit's restoreWrappedSlot counts the surviving pinned child before target, requests index 1, and routes the wrapper forward around the occupied slot, giving [other, pinned, wrapper]. The split indicator and the neighboring pane jump when the drop commits.
- evidence: read
- severity: medium
- size: function
- cause: preview preserves surviving pins without routing the replacement through the committed slot calculation
- confidence: sure

## A split preview withholds a measured floating target that the commit can wrap
- where: src/layout-node-adapter.ts:279 (projectDropChildren)
- scenario: A floating container shows an onto pane with floating placement, content sizing on both axes, and a positive measurement from ContainerHost, with no explicit placement size or preferred size. The split preview substitutes a wrapper item with the pane's hints and placement but no natural size. Floating layout withholds the zero-sized wrapper, and the adapter falls back to the unsplit layout. On drop, prepareFloatWrap assigns the measured size as the wrapper's preferred size, so the split is visible after commit.
- evidence: read
- severity: medium
- size: function
- cause: the projected wrapper omits the float slot's measured size
- confidence: sure

## Split preview children keep the temporary size written by floating
- where: src/layout-node-adapter.ts:581 (runStrategyForContainer)
- scenario: Float a pane with a 100px preferred width at a 200px tear size, then preview an x-axis split onto a 100px pane in another container with room for both. Without drop.wrap, the adapter feeds the source's 200px preferred width to the preview strip. splitInto docks the pane and restores its 100px preferred width, so the divider moves at commit. The same stale size can reach the onto half if that pane was floated earlier.
- evidence: read
- severity: medium
- size: function
- cause: unwrapped preview halves use pre-dock hints
- confidence: sure

## The slow reorder preview can put an excluded child back in a host's layout
- where: src/layout-node-adapter.ts:450 (runStrategyForContainer)
- scenario: A ContainerHost with `includeChild: (node) => node.kind !== 'overlay'` renders the strip panes but leaves an overlay to another renderer. Give the host a reorder preview for that overlay, which is already a visible child of the same parent. The filter removes it from the projected items, then the adapter treats its absence from that list as a reason to synthesize an incoming item. The overlay takes a strip slot during the preview even though the same host excludes it both before the preview and after the reorder commits.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: a filtered local child is mistaken for an arrival
- confidence: sure

## The split preview can carry stale pin metadata for a surviving sibling
- where: src/layout-node-adapter.ts:300 (projectDropChildren)
- scenario: In child order [source, target, pinned], split source into target. The preview removes source and puts pinned in slot 1, but sends its original placement.pinned value of 2 to the parent strategy. The store clamps the pin to 1 on commit. A custom strategy reading the documented placement pin can make a different layout decision between preview and drop.
- evidence: read
- severity: low
- size: line
- cause: split projection updates the wrapper pin alone
- confidence: sure

## A promoted pane previews with placement keys its old parent owned
- where: src/layout-node-adapter.ts:253 (projectDropChildren)
- scenario: A scrolling strip contains a two-child autoUnsplit group. The group's placement has no sticky key, but its surviving child has sticky: true in the inner strip. Drag the other child out into the outer strip. The preview lays out the group's slot using the promoted survivor and reports it as sticky. When the move commits, unsplitNode replaces the survivor's placement with the group's placement, so the pane stops sticking.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts, src/split.ts
- size: function
- cause: projected promotion merges placements while committed promotion replaces them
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

<!-- done: 8 findings, files read: 13 -->
