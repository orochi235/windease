## Insert previews can render a child the host excluded
- where: src/layout-node-adapter.ts:450 (runStrategyForContainer)
- scenario: A host filters out an existing child with includeChild and previews reordering that child within its current parent. projectDropChildren drops the child from items, but projectedInsertOrder still includes its ID. The missing item is then rebuilt from the store or taken from insertItem and spliced back into the filtered layout. A child this host does not render can therefore occupy a pane and resize its visible siblings during the preview.
- evidence: read
- severity: medium
- size: function
- cause: filtered same-parent child treated as an incoming layout item
- confidence: sure

## A rejected split preview can lose the explicit fallback flag
- where: src/layout-node-adapter.ts:596 (runStrategyForContainer)
- scenario: Call the exported helper with stripStrategy as the parent layout and propose a split onto a visible child the parent does not place, for example a child withheld by zoom. The missing slot triggers the recursive ordinary-layout call, which returns without isPreview, whereas the earlier rejection path explicitly returns isPreview: false. A host reading the public result cannot distinguish this rejected attempt from a layout that never received a preview.
- evidence: read
- severity: low
- size: line
- cause: recursive fallback discards the preview outcome
- confidence: sure

## A split preview drops the measured size of a floating target
- where: src/layout-node-adapter.ts:278 (projectDropChildren)
- scenario: Split onto a floating pane sized by content with a measured size of 240 × 160 and no preferred size. The outer preview item keeps the floating placement and sizing hints but loses the measured extent. floatingStrategy then falls back to zero size. On commit, prepareFloatWrap reads the incumbent's measurement from its host and gives the replacement wrapper that preferred size, so the preview can omit the very slot the drop will split.
- evidence: read
- severity: medium
- size: function
- cause: replacement preview projects hints without the floating slot's measured size
- confidence: sure

## An unsplit preview loses the lifted child's content measurement
- where: src/layout-node-adapter.ts:253 (projectDropChildren)
- scenario: Drag one pane out of a two-child autoUnsplit group into the surrounding strip. The survivor asks for content sizing, and only its current group's host has measured it. projectDeparture rewrites the survivor's parentId to the strip; measuredPreviewSize then sees no parent change and never asks the original group's host. The tentative strip falls back to an unmeasured size for the survivor even though its measured size is available.
- evidence: read
- severity: medium
- size: function
- cause: projected membership overwrites measurement provenance
- confidence: sure

## Hidden children carry stale pin indexes in split previews
- where: src/layout-node-adapter.ts:272 (projectDropChildren)
- scenario: A custom strategy reads hidden children's placement.pinned to mark reserved reveal slots. Start with a root ordered [source, target, hidden], with hidden pinned at 2, and split source onto target. The preview projects one visible outer slot and one hidden child, but sends placement.pinned: 2 for the hidden child. The committed outer order is [wrapper, hidden] and the store clamps the pin to 1.
- evidence: read
- severity: low
- size: function
- cause: projected pin metadata is updated only for visible items
- confidence: sure

## The default release watcher can miss the release it was installed to catch
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom seam uses watchRelease with just targetWindow, as CustomSeam.stories.tsx does. If capture is lost and the pointer is released over a descendant widget that stops pointerup propagation, the window's bubble listener never runs. The gesture remains active and its release listeners remain bound until another cleanup path runs. A window capture listener would see the release before the widget handles it.
- evidence: read
- severity: low
- size: line
- cause: release safety net defaults to the bubble phase
- confidence: sure

## Gesture's callback types admit async commits that can write after cancellation
- where: src/gesture.ts:18 (GestureOptions)
- scenario: A caller supplies `commit: async (pane) => { store.hideNode(pane); await save(); }` with a store-backed undo transaction. TypeScript accepts the function in the void-returning slot. release starts the callback and hides the pane, then runSynchronous sees the promise and throws. The gesture reports cancellation, the transaction cannot roll back the hide, and the async continuation can still run. The same typing hole admits an async undo.transact wrapper. Registration should reject these inferred async callbacks before a gesture can start.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback types erase Promise returns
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

<!-- done: 7 findings, files read: 13 -->
