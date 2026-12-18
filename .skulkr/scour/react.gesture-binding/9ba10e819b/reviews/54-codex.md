## A pending keyboard reveal can retain removed shadow trees indefinitely
- where: src/react/RevealHandle.tsx:157 (revealAndFocus)
- scenario: Reveal a workspace root whose chrome keeps its focusable store child offscreen while a loading view swaps open-shadow widgets. The retry keeps waiting because the store child is visible but lacks a visible wrapper. Each discovered shadow tree stays in the set with its listeners and observer registration after removal, and repeated replacements grow the retained subtree list until another input or a successful focus cancels it. Detached trees should be released during retries.
- evidence: read
- severity: medium
- size: function
- cause: append-only shadow discovery during deferred focus
- confidence: sure

## A workspace reveal can act on a seam whose visible endpoint was replaced
- where: src/react/Workspace.tsx:740 (permitsReveal)
- scenario: Arm a reveal between hidden root A and visible root B, then replace B with another visible root of the same ID before the store publishes. Release before the layout updates. The handle checks A's lifecycle and the live seam check can still use B's old measured box, so the reveal succeeds on the replacement pair. The workspace drag dispatch already rejects this mismatch using the lifecycles of both endpoints.
- evidence: read
- severity: medium
- size: function
- cause: missing endpoint identity validation in reveal dispatch
- confidence: sure

## Click affordances ignore their explicit paint depth
- where: src/react/affordances.tsx:624 (ClickAffordance)
- scenario: A custom strategy emits a click control with rect.z 1 and paintDepth 5 to sit over overlapping chrome at depth 3. The default renderer paints the button at depth 1, so the chrome receives the pointer press. The same affordance field is honored by the drag and reveal hit-area renderer.
- evidence: read
- severity: medium
- size: line
- cause: click button derives z-index solely from the rect
- confidence: sure

## Reveal retries miss new shadow roots inside an already observed shadow root
- where: src/react/RevealHandle.tsx:160 (discoverShadows)
- scenario: Reveal a pane with asynchronously mounted chrome inside an open shadow root. The retry observes that outer root. Then a host with its own open shadow root mounts inside it, followed later by the pane wrapper inside the inner root. The outer mutation triggers a retry, but discovery skips the already known outer root and never registers the inner one. Mounting the wrapper there does not trigger the retry, so focus waits for an unrelated update.
- evidence: read
- severity: medium
- size: function
- cause: traversal stops at already observed roots
- confidence: sure

## Nested keyboard reveals without a focus binding leave the DOM caret behind
- where: src/react/RevealHandle.tsx:209 (revealAndFocus)
- scenario: Tab to the reveal button for a focusable child of a standalone strip, or a strip nested in a workspace without a FocusProvider as in the nested reveal test. Press Enter. The pane mounts and its store ID becomes focused, but the reveal button unmounts and no adapter moves DOM focus to the pane. The next Tab starts from wherever the browser recovers focus instead of entering the revealed pane.
- evidence: read
- severity: medium
- size: function
- cause: unbound descendant handoff writes model focus only
- confidence: sure

## Moving a mounted flow shell to another scroller leaves its scroll listeners on the old ancestors
- where: src/react/focus/useFlowGeometry.ts:169 (useFlowGeometry)
- scenario: A host moves the same mounted flow shell between two ordinary scroll frames using DOM reparenting, such as moving a React portal host to another frame without changing the portal target. The observer watches ancestor attributes but not their child lists, and resize notifications call only measure. Scrolling the new ancestor does not update the published pane rects because the ancestry scan and listener registration never ran there.
- evidence: read
- severity: low
- size: function
- cause: ancestry watchers miss ordinary DOM reparenting
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 6 findings, files read: 9 -->
