## A tear can use the registered hit box instead of the mounted stack's body
- where: src/dnd/DragEngine/commit/tear.ts:101 (tearSizeReader)
- scenario: A mounted ContainerHost draws a tear-enabled stack in a 600px logical viewport. A headless DragEngine client registers that stack with only the required bounds callback, returning a clipped 300px hit box. Registering that target suppresses the existing mounted body's measurement even though the target supplies no drawnPlacements callback. The fallback lays the stack out at 300px and floats a narrower tab than the mounted stack drew.
- evidence: read
- severity: medium
- size: line
- cause: target registration suppresses the mounted measurement fallback
- confidence: sure

## A structural intent can wrap an onto-child that the host has withheld
- where: src/dnd/DragEngine/accept/intent.ts:31 (checkIntent)
- scenario: A registered outer drop resolver names the last pane of a nested paged container. Before release, the host advances that container to a different page and the resolver still names the same pane. The pane's lifecycle remains visible, so the check passes and a split wraps the pane on the page the user cannot see. The visibility check on its parent only inspects the branch through that container, leaving out the onto-child's own layout visibility.
- evidence: read
- severity: medium
- size: function
- cause: structural validation uses lifecycle alone for the onto-child
- confidence: sure

## A registration change can leave a stationary drop preview on its old geometry
- where: src/dnd/DragEngine/engine.ts:405 (resample)
- scenario: During an accepted hover, update the target registration with a new coordinate conversion for a changed content origin while keeping the same bounds, seam and pointer position. The registration update resamples and invalidates the trial, but withHover returns null for the unchanged public hover. A host drawing its preview from the drag subscription receives no update to redraw at the new local position. The explicit geometry refresh path already forces an emission for exactly this kind of unchanged screen offer.
- evidence: read
- severity: medium
- size: function
- cause: registration resampling omits the geometry refresh signal
- confidence: sure

## A turned overflow clip applies its padding along the wrong screen axes
- where: src/dnd/DragController.ts:110 (overflowClipEdge)
- scenario: A 90-degree CSS-turned wrapper uses overflow: clip and overflow-clip-margin: content-box, with 20px of left padding and no other padding. That padding removes 20px along screen Y. The hit-test starts with a screen-aligned client rect and removes the padding along screen X, so the visible strip next to one edge cannot take a drop and the clipped strip next to the other edge can.
- evidence: read
- severity: low
- size: function
- cause: local padding is applied to a screen-space bounding box
- confidence: sure

## Admission loses the measurement of the slot a content-sized wrapper takes
- where: src/dnd/DragEngine/accept/check.ts:199 (itemsIn)
- scenario: Split onto a content-sized pane whose mounted host measures it at 180px. The replacement inherits the pane's content-sizing hint, and previewLayout borrows the pane's measurement for the new wrapper. Admission reads the measurement under the newly allocated wrapper ID, which has no element. A custom canAccept that requires a measured width for content-sized items refuses a split that the preview layout has enough information to size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/site.ts, src/container-host/outcome-preview.ts
- size: design
- cause: admission omits the outgoing slot's measurement when projecting its replacement
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 5 findings, files read: 14 -->
