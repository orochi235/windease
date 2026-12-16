## Gesture accepts async commits and starts their work before rejecting them
- where: src/gesture.ts:20 (GestureOptions.commit), src/gesture.ts:188 (Gesture.release)
- scenario: A host supplies an async commit that saves a drop, then updates the tree after awaiting it. TypeScript accepts the callback through the void signature. Release calls it, throws, and ends the gesture as canceled, but the continuation can still update the tree after cancellation and outside the undo transaction.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback type admits promises
- confidence: sure

## Canceling from inside a gesture commit reports cancellation after the edit
- where: src/gesture.ts:212 (Gesture.release), src/gesture.ts:230 (Gesture.cancel)
- scenario: A synchronous commit applies a change that removes the gesture's owning component. If the host unmounts it synchronously, useGesture's cleanup calls cancel while commit is on the stack. onEnd receives cancel and release returns false even though the commit carried out the armed target.
- evidence: read
- severity: medium
- size: function
- cause: cancellation remains effective during commit
- confidence: sure

## A filtered headless layout adds incoming panes its filter excludes
- where: src/layout-node-adapter.ts:455 (runStrategyWithOptions)
- scenario: Call runStrategyForContainer with includeChild excluding a pane dragged from a different container. The exclusion check runs only for a same-parent source, then the adapter adds the incoming item without filtering it. The preview shows the pane and shifts siblings, while the same filter hides it immediately after it lands. A ContainerHost with the same filter suppresses this preview.
- evidence: read
- severity: medium
- size: line
- cause: filter check is restricted to reorders
- confidence: sure

## Split previews use a floated source's temporary preferred size
- where: src/layout-node-adapter.ts:623 (runStrategyWithOptions), src/layout-node-adapter.ts:629 (runStrategyWithOptions)
- scenario: Tear a tab whose preferred width was 90 px into a 240 px desktop window, then split it beside another pane in a strip with enough room. The preview restores only the onto-pane's docked hints. The incoming pane still contributes 240 px to inner strip sizing, while splitInto restores its 90 px preference when it clears the source's float metadata. The preview seam shifts on release.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/container-host/compute.ts
- size: function
- cause: missing source float cleanup in split projection
- confidence: sure

## Split previews use a rotated footprint for the outer slot of a floated desktop pane
- where: src/layout-node-adapter.ts:272 (projectDropChildren)
- scenario: Float a pane with hints.turn set to 90 degrees and an explicit tear size of 240 by 100, then split onto it in a desktop. The preview gives the outer item the 100-by-240 preferred size from replacementSizingHints. The desktop ignores the original pane's turn, and commit copies the explicit 240-by-100 float size to the wrapper. The two preview halves occupy a different rectangle from the committed split.
- evidence: read
- severity: medium
- size: function
- cause: float wrapper size is omitted from the preview projection
- confidence: sure

## Hidden pane metadata retains its old pin after a preview clamps the slot
- where: src/layout-node-adapter.ts:267 (projectDropChildren)
- scenario: A container has visible panes A and B and a hidden pane pinned last at index 2. Move A into a split with B. The committed two-child container clamps the hidden pane's pin to 1. The projected hidden row uses the new order for its before count, but a custom strategy reading its typed placement bag still sees pinned: 2.
- evidence: read
- severity: low
- size: function
- cause: projected pin indices are written only to visible items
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
