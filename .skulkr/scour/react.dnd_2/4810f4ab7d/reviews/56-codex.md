## Placed drop hit-testing uses preview stickiness with resting geometry
- where: src/react/dnd/useDropIntentTarget.ts:426 (useDropIntentTarget)
- scenario: Use a scrolling strip with `maxItems`, a sticky pane at the end of its placed subset, and an accept policy that allows an arrival over the cap. Inserting before the sticky pane can evict it from the preview. The resting sample brings its box back from the base layout, but the preview sticky map no longer marks it. The resolver can now use the ordinary strip ordering and overlap rules for a resting box that is still frozen, changing the seam that triggered the preview. The seam and layer rules should use the same sticky insets that produced the sampled boxes.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: mixed base and preview sticky maps
- confidence: likely

## Inactive-view tabs cannot be selected from a scoped tab model
- where: src/react/dnd/useStack.ts:180 (activate)
- scenario: Render two views of a stack with distinct child filters. Call the first view's activate with a visible tab admitted by the second view only, for example from a shared shortcut. The call exits before the store writes the shared selection, although the tab is a child and the stack arrangement explicitly allows selection in any admitting view. The scoped host is used both for drawing and to decide which tabs may be selected.
- evidence: read
- severity: low
- fix: src/react/dnd/useStack.ts
- size: function
- cause: scoped admission applied to shared selection
- confidence: sure

## A paint-skipped layer can still supply a pane to stack or split onto
- where: src/react/dnd/useDropIntentTarget.ts:148 (isDrawn)
- scenario: In a placed container that renders a pane through a layer carrying the same container marker, set that layer to `content-visibility: hidden` while keeping the destination container visible. The layer skips painting its children, but the pane's own computed visibility stays visible and the ancestor's display stays block. The resolver then supplies the pane's resting layout rect and can stack or split onto the invisible pane. The boxed-pane fixture in useDropIntentTarget.test.tsx exercises this same geometry with `display: none`.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: ancestor check omits content visibility
- confidence: sure

## Late shadow attachment can strand reorder handles without their touch policy
- where: src/react/dnd/useReorderSources.ts:485 (bindHandlePolicy)
- scenario: Mount a handle-mode reorder source containing an already-defined custom element that renders its open shadow tree lazily after mount, with a marked grip inside. When the component calls attachShadow and inserts the grip, no watched tree gets a mutation and upgrades.see ignores the already-defined name. A mouse press can use the grip through the composed event path, but the grip never gets the touch claim or hold styles until an unrelated observed mutation causes another scan.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: design
- cause: watcher cannot discover shadows attached after definition
- confidence: sure

## Pressing a stale reorder wrapper can drag a replacement pane
- where: src/react/dnd/useReorderSources.ts:645 (useReorderSources)
- scenario: With notification throttling enabled, unregister a visible child and register and show a different child under the same ID and parent before publication. Press the old child's still-rendered reorder wrapper and move past the threshold. The press captures the replacement's lifecycle from truth, so the later identity check succeeds and the drag operates on the replacement. The press should belong to the registration represented by the rendered wrapper. The delayed publication of a replacement under the same ID is exercised in src/store.throttle.test.ts.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: press identity taken from truth instead of the rendered registration
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts
src/react/dnd/watchDragLocks.ts

<!-- done: 5 findings, files read: 7 -->
