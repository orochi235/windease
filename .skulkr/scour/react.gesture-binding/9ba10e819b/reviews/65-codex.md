## Reveal travel uses the zoom from pointerdown for the entire drag
- where: src/react/RevealHandle.tsx:110 (step)
- scenario: Start opening a hidden strip pane in a width-fitted container, then resize its enclosing frame while the pointer is held. Once the frame fits at double its initial scale, subsequent screen movement adds twice the actual layout travel and can arm the reveal before the pointer has moved far enough in the current view. The regular resize handle reads its frame on each sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointerdown frame is reused for later deltas
- confidence: sure

## Two container views sharing a scroller route keyboard actions through the last bound host
- where: src/react/container-layout/layout.ts:223 (observeViewport)
- scenario: Render two views of the same parent inside one scroll wrapper, using that wrapper as both views' scrollRef and giving the views different fixed viewports or strategy registries. Both register under the same element and parentId, so the second overwrites the first. An arrow key in the first view passes the second host to navigation. Unmounting the second view then removes the entry altogether even though the first view is still mounted.
- evidence: read
- severity: medium
- fix: src/react/container-layout/binding.ts
- size: function
- cause: keyboard host indexed by shared measurement element
- confidence: sure

## A fitted container resolves class-directed logical margins on the wrong element
- where: src/react/container/store.tsx:255 (StoreContainer)
- scenario: In an LTR parent, render a fitted Container with className for a class that sets direction: rtl and style={{ marginInlineStart: 24 }}. The class stays on the inner box, while splitFrameStyles sends the margin to the outer fitting frame. The frame receives direction only from inline style, so the margin opens 24px on the left instead of the right. A class-defined writing-mode similarly sends the margin to the wrong axis.
- evidence: read
- severity: low
- fix: src/react/container-layout/styles.ts
- size: design
- cause: logical margins and their CSS direction are applied to different elements
- confidence: sure

## A workspace seam can keep the previous strategy's size limits
- where: src/react/Workspace.tsx:267 (Workspace)
- scenario: Mount a root in a fixed CSS slot with its Container and StrategyRegistryProvider in a child component. Change that child's registry to replace the root strategy with one whose limits require a wider minimum. The host changes, but the store and root border box can stay unchanged, so Workspace keeps the previous separator range and drawn size. Resize dispatch queries the live host and clamps to the new floor, which disagrees with the displayed range.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: arrangement subscribes to store publications but size limits also depend on attached hosts
- confidence: sure

## Keyboard rearrangement bypasses controlled order without a DragProvider
- where: src/react/container/store.tsx:210 (StoreContainer)
- scenario: Render a strip with FocusProvider and onChildOrderChange, without a DragProvider. Focus the first pane and press Shift+Right. FocusProvider can apply the rearrangement without a drag controller, but StoreContainer registered the order owner only through that controller. The keyboard gesture writes childOrder directly and never calls the owner.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: keyboard order control is registered only on the pointer drag controller
- confidence: sure

## A stale keyboard reveal can show a replacement pane
- where: src/react/RevealHandle.tsx:76 (revealWithKeyboard)
- scenario: In a strip with throttled publication, replace a hidden pane with another hidden pane using the same ID and slot before the old reveal button re-renders. Press Enter on the old button. The keyboard path looks up the replacement in truth by ID, and the live layout still offers a reveal for that ID and direction, so the old button shows and can focus the replacement. A pointer drag already in flight checks the lifecycle instance before it can do the same.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyboard activation binds to the current ID instead of the rendered lifecycle
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/overflow.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 6 findings, files read: 14 -->
