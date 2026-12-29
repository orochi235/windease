## Inserting a portaled child before an ordinary sibling appends it to the store order
- where: src/react/ParentContext.tsx:282 (useChildRegistry.snapshot)
- scenario: In a declarative container with ordinary children A and B and no explicit order, insert a portaled child P before A in JSX. The bound registry starts from A,B and appends P. DOM sorting can only permute A and B, and the portal reporting pass can only permute the existing outside slots, so the store receives A,B,P instead of P,A,B.
- evidence: read
- severity: medium
- size: function
- cause: portal reports can only permute existing outside slots
- confidence: sure

## Keyboard hide emits a resize report that the concepts guide says is suppressed
- where: src/react/AffordanceHandle.tsx:808 (AffordanceHandle.onKeyDown)
- scenario: The concepts guide describes pointer and keyboard gestures together and says a gesture that ends by hiding a pane is silent. With a hide-enabled strip seam, press Home, push farther with the arrow until it arms, then press Enter. The first keyup reports the resize and Enter reports the restored size. The second notification is explicitly asserted by src/react/seam-resized.test.tsx, so consumers following the guide can miss a notification their listeners will receive.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: documentation omits the keyboard restoration notification
- confidence: sure

## An inner store can register drag targets on the outer store's controller
- where: src/react/Provider.tsx:17 (StoreScope)
- scenario: Inside store A's DragProvider, mount a Provider for store B with an acceptsDrops Zone whose ID also exists in A. DetachedScope resets the parent and layout contexts but leaves DragContext inherited. The B Zone registers its element under that ID on A's controller, so dropping an A pane over B's element can move that pane to the matching A zone. B's element should never stand in for an A node.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/dnd/DragProvider.tsx
- size: function
- cause: store boundary leaves the enclosing drag controller in scope
- confidence: sure

## Unmounting from a placement listener can lose the last committed resize report
- where: src/react/AffordanceHandle.tsx:346 (AffordanceHandle.dispatch)
- scenario: A strip resize writes placement on the first pointer sample. A node.placementChanged listener uses flushSync to remove the affordance layer while leaving the panes mounted. Cleanup finishes the press and consumes its empty report because the host has committed and emitted the placement event but has not yet returned from mutate and merged the sample's drag log. The panes retain the changed widths and seam.resized never fires, even though the documented seam-removal path reports retained widths.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: teardown can consume the report before dispatch merges the committed sample
- confidence: sure

## Hiding with an armed pointer seam overwrites a newer host resize
- where: src/react/AffordanceHandle.tsx:391 (AffordanceHandle gesture commit)
- scenario: Drag a hide-enabled strip seam to its clamp and arm it. Before pointerup, host code changes the width of a pane resized by that drag, such as a synchronized inspector width in another view. The pane keeps its ID, parent and visibility, so samePress still accepts the release. If the victim remains clamped, commitBury restores the pane's press-time width because it is in the written set, discarding the later host width. The keyboard path already guards against restoring over intervening host writes.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: pointer hide restores from the initial capture without comparing the last gesture write
- confidence: likely

## A pane replaced under the same ID is reported as resized by the old pane's gesture
- where: src/react/AffordanceHandle.tsx:120 (emitResize)
- scenario: Resize a strip pane, then replace it under the same ID and parent before releasing the pointer, for example by applying a new document snapshot to the same store. The participant identity comparison ends the old gesture. Its report checks only that a node with the ID still has that parent, so the README's save listener reads and saves the replacement pane's untouched size as a user resize. The old pane's report should exclude the new registration.
- evidence: read
- severity: medium
- size: function
- cause: reporting filters by ID and parent without checking the logged lifecycle identity
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
