## Release can use a background drop registration while a native modal is open
- where: src/dnd/DragEngine/engine.ts:753 (drop)
- scenario: Register two views of a destination, with an accepting view inside a native dialog and a more recent view behind it that refuses. Hover and the release sample choose the accepting view because the controller scopes layer presence to the modal. Gesture.release then rechecks permission outside that scope, where the newer background layer supplies the policy, so the seemingly valid drop is canceled. If both views accept, the unscoped commit can still use the background view's geometry for a tear. The release should use the modal registration throughout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: modal scope ends before release admission and commit
- confidence: sure

## The frame loop can stamp the background copy of a modal drop target
- where: src/dnd/DragController.ts:531 (requestFrame)
- scenario: Register the same container in an open native dialog and in a newer background view. The scoped hover stamps the dialog element, then the frame callback calls reflectHover after that scope ends. elementOf now picks the background copy and moves data-drop-target or data-drop-rejected there. The interaction indicator should remain on the dialog view while it owns the hover.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hover reflection rereads layers outside the hit-test scope
- confidence: sure

## A controlled insert still selects the arriving tab in its hypothetical move
- where: src/dnd/DragEngine/commit/apply.ts:288 (write)
- scenario: Drop into a controlled stack with show 'dropped' and an existing active tab. applyDrop explicitly sets select to false for the hypothetical insert so the host owns tab selection. write omits STACK_ARRIVAL when select is false, and moveNode treats omission as permission to select according to the stack's show rule. The trial can show the incoming tab or pass that selected state to canAccept even though the host has only been offered an order.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit selection suppression is discarded when building move options
- confidence: sure

## A store-backed owner can redirect a pane while its host-backed source is told it went to the original destination
- where: src/dnd/DragEngine/commit/apply.ts:209 (commitOrder)
- scenario: Drag a pane from host-controlled A onto store-controlled B. B's store-backed callback moves it to an uncontrolled overflow container C. Both B's and C's admission policies allow the outcome. The trial and commit see the pane in C, but calls(false) uses the proposal from the bare move to B, so A's callback receives toParentId B and B's proposed toOrder. A host coordinating its rendered lists from that payload receives the wrong destination.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: host callback arguments retain the bare trial destination after the store owner redirects
- confidence: sure

## An ancestor outside a native dialog can clip drop targets inside it
- where: src/dnd/DragController.ts:203 (eachClip)
- scenario: Put a native modal dialog inside a small overflow-hidden wrapper and show it with showModal. A drop target inside the dialog can be visible outside the wrapper because the browser paints the dialog in the top layer. eachClip continues walking past the dialog, applies the wrapper's overflow clip, and removes the visible portion from DnD hit-testing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor overflow traversal crosses the top-layer boundary
- confidence: sure

## A quarter turn applies one-axis overflow clipping along the wrong screen axis
- where: src/dnd/DragController.ts:230 (eachClip)
- scenario: Give a wrapper overflow-x: clip and overflow-y: visible, rotate it 90 degrees, and let a target extend past its local right edge. The browser clips that extension along screen Y. eachClip transforms the clip rectangle but still applies the x overflow rule along screen X, allowing drops over the clipped extension and potentially cutting off the visible overflow on the other axis.
- evidence: read
- severity: low
- fix:
- size: design
- cause: local overflow axes are interpreted as screen axes after transformation
- confidence: sure

## A mixed controlled hover drops store-owner writes before checking a host-owned transfer
- where: src/dnd/DragEngine/commit/apply.ts:194 (commitOrder)
- scenario: A store-backed source owner writes state used by the destination's canAccept check and leaves the pane for the host-backed destination owner to move. While hovering, attempt rolls the state write back with NOT_MOVED and checks the bare move against the old state. The live branch writes the source owner's state and runs the bare trial with that state still applied. A policy that admits only the new state rejects a transfer that the live branch would admit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the hover fallback rolls back writes that the live fallback keeps
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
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

<!-- done: 7 findings, files read: 15 -->
