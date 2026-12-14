## Rendering any container with reorder bindings on the server throws
- where: src/react/dnd/useReorderSources.ts:72 (useReorderSources)
- scenario: Render a normal Container or preset with React DOM's server renderer → its unconditional reorder hook calls useSyncExternalStore without getServerSnapshot, so rendering throws even when reorder is disabled. Server rendering should produce the container markup.
- evidence: read
- severity: high
- size: function
- cause: missing server snapshot callbacks on both config subscriptions
- confidence: sure

## A parent grip can capture a drag meant for an implicit child grip
- where: src/react/dnd/useDragHandle.ts:80 (useDragHandle)
- scenario: Put a reorderable list inside a panel whose explicit DragHandle wraps its contents (including the whole-pane preset grip) → pressing an implicit child reorder grip starts both trackers, since the parent checks only explicit grips. The first tracker to begin wins outright, but if the child uses hold-to-drag the parent's ordinary touch threshold wins before the child's hold can arm. The innermost grip should own the press.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: explicit grips recognize only nested explicit grips
- confidence: sure

## Changing inline drop configuration cancels an in-progress drag
- where: src/react/dnd/DragProvider.tsx:86 (DragProvider)
- scenario: A parent uses stackConfig={{ headerSize: 30 }} and rerenders while dragging, for example when a live selection or counter changes → the same configuration creates a new controller and the old controller's effect cleanup cancels the drag. An unrelated render with the same drop settings should preserve the gesture.
- evidence: read
- severity: medium
- size: design
- cause: controller lifetime keyed to config object identity
- confidence: sure

## Rerendering a target can reverse which registration supplies its policy
- where: src/react/dnd/useDropTarget.ts:18 (useDropRegistration)
- scenario: A host layers useDropTarget with an acceptPolicy that refuses on top of a Container whose own acceptPolicy allows. The override registers last and wins. A later Container render recreates its inline policy and therefore its register function → the hook removes and appends the base registration, which now wins over the untouched override. Updating the base policy should preserve the override's priority.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/DragController.ts
- size: design
- cause: callback changes replace registrations and alter layer order
- confidence: sure

## Re-registering a live preview target can make release resolve against displaced panes
- where: src/react/dnd/useDropIntentTarget.ts:126 (useDropIntentTarget)
- scenario: Hover the first half of a strip's first pane to preview insertion at the start. While the preview is displayed, rerender with a newly allocated inline dropIntent or acceptPolicy callback. That replaces the registration and discards the cached pre-preview rectangles → its next hit-test (including release) measures the displaced panes as if they were the originals. A split or stack band can turn into an insert or a different target; the original geometry should survive option updates during the preview.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: design
- cause: preview baseline lifetime tied to registration callback identity
- confidence: sure

## A two-item horizontal flow list uses a vertical axis during same-parent reorder
- where: src/react/dnd/useDropIntentTarget.ts:153 (useDropIntentTarget)
- scenario: Render two panes side by side in a CSS flow container and drag the left pane to the right half of the other at a y coordinate above its center → the source is filtered out before axis inference, axisFromRects falls back to y, and the insertion remains before the other pane. The row should use horizontal midpoints while the drag is in flight.
- evidence: read
- severity: medium
- size: line
- cause: axis inference loses the source rectangle
- confidence: sure

## Edge scrolling keeps targeting a detached scroll wrapper after replacement
- where: src/react/dnd/useDropIntentTarget.ts:99 (useDropIntentTarget)
- scenario: Replace the element holding a stable scrollRef while preserving the mounted Container and its target element, for example by moving the ref between two existing ancestor wrappers at a responsive breakpoint → edge scrolling keeps using the previous wrapper captured by the target registration. The live scrollRef element should get the edge bounds and scroll updates.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropTarget.ts, src/dnd/DragController.ts
- size: design
- cause: scroll element read only on target registration
- confidence: sure

## A configured split axis makes the layout preview disagree with the drop
- where: src/react/dnd/useDropPreview.ts:70 (useDropPreview)
- scenario: Set DragProvider splitConfig={{ axis: 'x' }} with an x-axis parent and the default layout preview. Hover its top split band → splitPreviewPlacements spreads the config after the y-axis intent and previews a left/right split, but store.splitInto applies the intent axis after spreading config and commits a top/bottom split. The preview and commit should use the same effective axis. The DragProvider prop documentation currently promises that config overrides the axis.
- evidence: read
- severity: medium
- fix: src/layout/split-preview.ts, src/store.ts, src/react/dnd/DragProvider.tsx
- size: line
- cause: opposite spread order for the preview and committed split axis
- confidence: sure

## During an insert preview the selected tab can disagree with the pane being shown
- where: src/react/dnd/useStack.ts:61 (useStack)
- scenario: Give a two-tab stack no explicit activeId, then drag its second tab to an insertion seam before the first. The preview puts the dragged tab first in the strategy's item list and the strategy shows it, while useStack still reports the first child in committed order as active. The tab model and body should agree during the preview.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: tab selection uses committed order while the strategy uses preview order
- confidence: sure

## Canceling an active drag with Escape lets the release click activate the grip
- where: src/react/dnd/pointerDrag.ts:89 (trackPress)
- scenario: Put useDragHandle on a button with an onClick action, move 5 pixels while staying inside the button, press Escape, then release over the same button → the controller subscription removes the release handler before it can swallow the browser click, so the action fires after the user canceled a drag. Once the threshold was crossed, release should stay consumed even after cancellation.
- evidence: read
- severity: medium
- size: function
- cause: cancellation removes post-drag click suppression
- confidence: sure

## An interrupted mouse press can later start or resume a drag with no button held
- where: src/react/dnd/pointerDrag.ts:113 (trackPress)
- scenario: Press a grip, switch windows before releasing, release in the other window, then return and move the mouse. The tracker only listens for pointer release or cancel in the original window, and accepts moves with buttons=0, so the drag can start or follow the mouse after the original press is over. The interrupted press should be discarded.
- evidence: read
- severity: medium
- size: function
- cause: no blur teardown or pressed-button check on movement
- confidence: likely

## A drop target can keep measuring a removed element after a child-only render
- where: src/react/dnd/useDropTarget.ts:16 (useDropRegistration)
- scenario: A component calls useDropTarget and passes its object ref to a child that renders its own root. The child uses local state to swap that root from a div to a section → React updates ref.current but the hook owner does not render, so the registration still measures the detached div and drops over the visible section are missed. The registered geometry should follow the committed ref.
- evidence: read
- severity: medium
- size: design
- cause: ref observation depends on the hook owner committing
- confidence: sure

## Scrolling during a preview moves the cached hit box of a frozen pane
- where: src/react/dnd/useDropIntentTarget.ts:135 (useDropIntentTarget)
- scenario: In a scrolling grid with a frozen header row and split or stack drops enabled, create an insert preview and scroll while remaining over the grid. The target translates every cached child rect by the box's scroll displacement, including the headers that stuckRect keeps on screen → the next sample can miss a visible header or resolve against a body pane behind it. The frozen header's hit box should track its displayed position.
- evidence: read
- severity: low
- size: design
- cause: uniform scroll displacement applied to sticky and ordinary panes
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 13 findings, files read: 12 -->
