## Importing core reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: Import the core entry point in a browser with no WINDEASE_TRACE override → module initialization reads the window's localStorage. The core boundary requires browser reads to live in adapters, with core tracing configured through its runtime API.
- evidence: read
- severity: low
- fix: CLAUDE.md
- size: function
- cause: browser configuration discovery in core initialization
- confidence: sure

## An idle store schedules an animation frame when its turn driver is attached
- where: src/turn-dom.ts:33 (driveWithRaf)
- scenario: Attach the driver in a mount effect to a fresh store with no turns → it requests a frame and calls tick on that frame despite the driver's documented idle behavior. The initial request is needed only for stores that already have a live turn.
- evidence: read
- severity: low
- fix: src/store/store.ts, src/store/turn.ts
- size: function
- cause: unconditional frame request on attachment
- confidence: sure

## Pointer coordinates lose the scroll offset when the layout element itself scrolls
- where: src/view-dom.ts:67 (layoutPointIn)
- scenario: Bind the documented ContainerHost.observePointer(el) to a scrolling layout element. After scrolling down 120 layout pixels, a pointer 20 pixels below the inner top edge reaches a strategy at y=20 instead of y=140. Grid cell targeting and preview cursors use the same conversion when their measured box is the scroller.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: conversion stops at the padding edge of the scrollport
- confidence: sure

## A stale workspace reveal can bypass a resize lock on another seam sharing its axis
- where: src/workspace.ts:127 (canCommitWorkspaceReveal)
- scenario: Give a sidebar two horizontal seams, each sizing the sidebar, with the upper neighbor hidden and its reveal handle showing. Lock the lower neighbor's resize while the store holds publication and release the visible reveal handle. Layout would suppress the handle with the live lock because it checks the whole seam group. The release checks only the upper seam and shows the upper root anyway.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: commit guard checks a single seam instead of the live group
- confidence: sure

## A stale workspace reveal can show a root after both sides have been hidden
- where: src/workspace.ts:127 (canCommitWorkspaceReveal)
- scenario: Start revealing a hidden sidebar from its visible neighbor, then hide that neighbor while a lifecycle dwell keeps its published record visible. Releasing the handle shows the sidebar even though the seam has no live visible anchor. Layout emits a reveal only when exactly one endpoint is hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit guard omits the visibility condition used by layout
- confidence: sure

## A visible root can lose its saved width while another neighbor is unmeasured
- where: src/workspace.ts:223 (workspaceSizing)
- scenario: A sidebar has a saved width and two horizontal seams, one to a hidden upper pane and one to a shown lower pane. When the lower pane has no measurement yet, arrangeWorkspace sets fill.w and drops the sidebar's saved width as if both neighbors were gone. The sidebar jumps back to its saved width when the lower pane is measured, even though that pane's lifecycle never changed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: visible neighbor flag depends on resolved geometry
- confidence: sure

## A workspace can resize a root that no longer belongs to it
- where: src/workspace.ts:430 (dispatchWorkspaceSeam)
- scenario: A headless host removes a root from its workspace while leaving the root registered in the store. If the host still has the prior seam and measurements for one update, a queued drag for the old handle still writes hints.size to the removed root. arrangeWorkspace can also emit that seam with the new roots list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam endpoints are validated against the store but never against workspace membership
- confidence: sure

## A hidden resize-locked root disables an unrelated visible seam
- where: src/workspace.ts:117 (resizeLocked)
- scenario: Give a sidebar two horizontal seams that both size it, one beside an upper pane and one beside a lower pane. Lock the upper pane's resize and hide it. The sidebar and lower pane still share a visible seam, but the hidden upper pane's lock suppresses its handle and rejects its drags. Resizing the visible pair cannot move an edge of the hidden pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group lock checks include seams with hidden neighbors even for a visible resize
- confidence: sure

## A workspace seam treats an explicit zero size ceiling as unlimited
- where: src/workspace.ts:107 (ceilingOf)
- scenario: A host temporarily sets a sidebar's maxSize.w to 0 to keep it collapsed without hiding it. Dragging the workspace seam can expand it to a positive width. Zero is a valid explicit ceiling in the strip sizing path and should cap workspace resizing too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: positive-only check on a nonnegative size limit
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

`src/throttle.ts` is absent at the frozen commit. The replacement entry point, `src/throttle/index.ts`, was consulted as supporting context.

<!-- done: 9 findings, files read: 6 -->
