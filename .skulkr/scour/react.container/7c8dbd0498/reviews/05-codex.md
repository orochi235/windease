## A rerendered pane jumps ahead of its memoized siblings in store order
- where: src/react/ParentContext.tsx:65 (useChildRegistry)
- scenario: A grid Zone renders two memoized Panels A and B in that order with no explicit order values. Update only B's title while rerendering the Zone. B reports in this render and A's memoized render is skipped. The snapshot prepends B to the retained A entry, so PresetShell reconciles childOrder to [B, A] and the grid swaps the panes even though their JSX order stayed [A, B].
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render reports treated as a leading run
- confidence: sure

## A declarative Container leaves its descendants reading the outer layout
- where: src/react/Container.tsx:289 (DeclarativeContainer)
- scenario: A strategy-hosting Zone renders a JSX Container for another registered parent ID and the Container renders a content-sized Panel. ParentScope binds the Panel to the inner ID, but the Zone's LayoutScope still reports placed mode and supplies its natural-size observer. The Panel gets a measurement wrapper and reports its dimensions to the unrelated outer host even though the JSX Container runs no strategy. Its descendants should get an empty layout scope, as they do under a plain preset container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent context changes without resetting layout context
- confidence: sure

## Enter can commit a pointer bury before the pointer is released
- where: src/react/AffordanceHandle.tsx:294 (onKeyDown)
- scenario: Drag a focused strip seam with overshoot hide or destroy until it arms, then press Enter while holding the mouse button. The keyboard handler releases the pointer's shared Gesture and hides or destroys the pane immediately. Keyboard confirmation should apply to keyboard arming only, leaving the held pointer free to reverse the move or cancel before release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard cancel bypasses pointer teardown
- confidence: sure

## A failed pointer capture can leave a seam permanently in drag mode
- where: src/react/AffordanceHandle.tsx:143 (onPointerDown)
- scenario: On WebKit, press a seam in an overlay scrollbar's strip where the scrollbar takes the pointer and capture fails, then release outside the handle. RevealHandle explicitly handles this sequence with a window release watcher. AffordanceHandle keeps its pointer record and marks resizing active before attempting capture, then relies on local pointerup, pointercancel, or lostpointercapture, none of which reaches it in this sequence. The next press is ignored and settling stays suppressed until Escape or unmount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no release fallback when capture fails
- confidence: likely

## Hiding through a seam can undo changes to an unrelated pane and fail partway
- where: src/react/AffordanceHandle.tsx:80 (capture)
- scenario: In a horizontal neighbor-resize strip with overshoot hide, drag the A–B seam far enough to resize both panes. During that gesture the host explicitly changes C's fixed size and locks C's resize axis, then the user buries B. The handle captured C along with A and B. commitBury restores A and B first, then tries to restore C and throws LockedError before hiding B. The transaction has already mutated A and B. Even without the lock, C's unrelated host update would be reverted.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts, src/layout/strip/drag/dispatch.ts
- size: design
- cause: whole-row snapshots restored without tracking gesture writes or validating patches
- confidence: sure

## An overlay callback reads the enclosing layout instead of its own container's layout
- where: src/react/Container.tsx:457 (StoreContainer)
- scenario: On a stack with stacked tabs, call useStack(parentId) directly in the Container overlay callback as README's stack-band section describes. The callback runs before the new LayoutScope is entered, so useStack reads the outer or default context and has no band or tab rects for this stack even though its strategy emitted them. If the parent node becomes available after the first render, the early return also changes whether the callback's hooks run in StoreContainer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render callback executes outside its layout provider and on a conditional hook path
- confidence: sure

## Omitting chrome suppresses explicitly enabled overlays and affordances
- where: src/react/Container.tsx:455 (StoreContainer)
- scenario: Mount a registered strip with visible children using <Container parentId={id} viewport={{ w: 400, h: 200 }} affordances overlay={<Status />} />. The strategy runs but the early return drops Status and every interactive gutter. Chrome is optional and only supplies per-child UI, so omitting it should still allow the explicitly requested overlay and affordances.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing child chrome short-circuits the entire container
- confidence: sure

## The invisible same-parent preview remains keyboard-focusable and interactive
- where: src/react/Container.tsx:552 (StoreContainer)
- scenario: Drag a focused pane with a button or input in its chrome to a new slot in the same container. The source wrapper and its descendants remain in the tab order and hit-testing at the preview location because only opacity changes. Pressing Tab or an activation key can reach UI the user cannot see during the drag. The source needs to stay mounted for drag continuity while its concealed UI is removed from interaction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opacity is the only interaction boundary on the preview source
- confidence: sure

## Root continues to display a previous store after its store prop changes
- where: src/react/NodeRenderer.tsx:88 (Root)
- scenario: Mount Root with one workspace's Store and then pass a fresh Store when the user opens a different workspace, leaving Root at the same JSX position. RootList keeps subscribing to the previous workspace because Provider captures its initial store. Root's public contract says it renders the roots of the supplied store and does not expose Provider's initial-value semantics.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the public store prop is passed to an initial-value-only provider
- confidence: sure

## Auto-measured Containers can leave negative overflow unreachable
- where: src/react/Container.tsx:393 (StoreContainer)
- scenario: Put a desktop Container with auto-measured viewport inside an overflow:auto wrapper and let a window move partly left of x=0. Without scrollRef the auto-measured branch skips scrollExtentStyle, including its compensating left margin, so the scroller cannot reach the window's negative extent. The same layout with a fixed viewport adds the margin even without scrollRef. README's overflow contract says a scrolling wrapper is sufficient to get the grown box, while scrollRef is independently documented for scroll-aware geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow styling depends on both viewport source and scroll tracking
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 10 findings, files read: 6 -->
