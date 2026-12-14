## A release can commit a target after its permission check has been invalidated
- where: src/gesture.ts:140 (Gesture.release)
- scenario: A host uses the store's transaction wrapper for a drop and a transaction.begin listener updates the relevant lock. Gesture checks permits before entering the transaction, then its inner apply checks only the generation and target identity. Its commit callback still runs under the newly refused permission, so a custom commit can mutate anyway or a guarded commit can throw.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: permission checked before transaction callbacks run
- confidence: sure

## Restarting a gesture from its idle notification disarms the new target in the host
- where: src/gesture.ts:183 (Gesture.end)
- scenario: A subscriber queues the next interaction and begins and arms it as soon as the previous gesture publishes idle. The old end then calls onArm(null) after the new gesture's onArm(target), so an imperative host clears the highlight while state().armed still holds the new target.
- evidence: read
- severity: low
- fix: src/gesture.ts
- size: function
- cause: teardown callbacks run after a reentrant state notification
- confidence: sure

## A subscriber's equivalent offer can swallow the initial arm callback
- where: src/gesture.ts:117 (Gesture.offer)
- scenario: A host subscriber refreshes an armed target once with updated geometry for the same ID, using the documented same comparator. The nested offer publishes the refreshed target but sees no arm change. The original offer sees its state replaced and skips onArm, so the gesture holds an armed target while the imperative highlight never appears.
- evidence: read
- severity: low
- fix: src/gesture.ts
- size: function
- cause: arm delivery depends on the exact published state object
- confidence: sure

## A stopped pointerup bypasses the default release safety net
- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: Pointer capture is lost during a custom seam gesture and the release lands on an embedded control that calls stopPropagation on pointerup. The documented watchRelease call with no options only watches the window's bubble phase, so it never ends the gesture or runs the host's release cleanup.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: line
- cause: default window listener runs after element handlers
- confidence: sure

## Window release and Escape listeners miss events from a same-origin iframe
- where: src/gesture-dom.ts:16 (cancelOnEscape), src/gesture-dom.ts:54 (watchRelease)
- scenario: A React app in the top document mounts a custom seam into a same-origin iframe with a portal. The helper attaches to the top window, so pointerup elsewhere in the frame after lost capture and Escape while focus is in the frame never reach it. The helpers expose no way to select the frame's window.
- evidence: read
- severity: low
- fix: src/react/RevealHandle.tsx, src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts
- size: design
- cause: listeners bind to the module realm's window
- confidence: sure

## Undo and redo accept async restores that can erase the redo tail
- where: src/history.ts:54 (HistoryController.undo), src/history.ts:64 (HistoryController.redo)
- scenario: A TypeScript consumer passes an async restore that awaits loading resources before hydrating the snapshot. The void callback type accepts it, but visit drops the suppression flag as soon as the promise is returned. A recording subscriber can then push the hydrated snapshot as a new entry and discard the redo tail. The documented synchronous callback requirement needs to be reflected by the type.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: design
- cause: void callback accepts promises
- confidence: sure

## Split preview halves disagree about whether their shared slot is sticky
- where: src/layout-node-adapter.ts:229 (runStrategyForContainer)
- scenario: In a scrolling strip, split a leading pane with placement.sticky set to true. The outer layout records the slot as sticky under ontoId, then the adapter substitutes two half rects and leaves the sticky map keyed only by ontoId. The old pane's half can stay fixed while the dragged half scrolls away. After commit the new group inherits the sticky placement and both halves move together.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/react/dnd/useDropPreview.ts, src/react/Container.tsx
- size: design
- cause: slot metadata is left attached to only one half
- confidence: sure

## Split preview sizes a content-measured pane differently from a wrapped drop
- where: src/layout-node-adapter.ts:203 (runStrategyForContainer)
- scenario: Split a strip sibling along the pane's content-sized axis into a destination with drop.wrap enabled, using a source whose measured extent differs from its preferred size. Preview passes the source's sizing hint and natural extent to the inner strip. Commit inserts the wrapper as the strip child and copies preferredSize but omits sizing, so the split seam moves on release.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/dnd/structuralDrop.ts, src/react/dnd/useDropPreview.ts
- size: design
- cause: preview lays out the unwrapped source
- confidence: sure

## A split preview accepts a simultaneous grid cell drop
- where: src/layout-node-adapter.ts:157 (runStrategyForContainer)
- scenario: A headless TypeScript host constructs a LayoutPreview with split and cell while converting a grid hover into a split. The outer preview removes the source to make room for a split group, then grid layout consumes cell and inserts the source as a separate grid item. The adapter replaces that item's rect with a split half, leaving other cells or overflow laid out around a child that will never occupy that grid cell. The type should prevent carrying both intents.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/react/dnd/useDropPreview.ts
- size: design
- cause: competing drop intents share an optional-field bag
- confidence: sure

## The documented final argument for a collapse drag now has a different type
- where: src/layout-node-adapter.ts:150 (runStrategyForContainer)
- scenario: A headless caller follows the README instruction to pass its collapse drag as the last argument of runStrategyForContainer. That parameter is splitStrategy, so a CollapseDrag passed there fails to typecheck. The drag belongs in the preceding slot.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: positional documentation drift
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

<!-- done: 10 findings, files read: 12 -->
