## A held reveal crosses into a replacement container strategy
- where: src/react/RevealHandle.tsx:153 (RevealHandle)
- scenario: Start dragging a hidden pane's reveal handle, then swap the container's strategy implementation to one that draws a reveal with the same ID, kind, pane and direction. The handle and the pane lifecycle survive the swap. Release commits through the replacement strategy's live check and can show the pane using travel accumulated on the previous strategy. A press from the old strategy should expire, as it does for the layer's custom and click affordances.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: held reveal checks pane identity without checking the container strategy installation
- confidence: sure

## A workspace seam can save a size that its root never draws
- where: src/react/Workspace.tsx:652 (WorkspaceRoot)
- scenario: Give a workspace root `style={{ width: 240, inlineSize: 240 }}` in horizontal writing mode, for example as a component's physical fallback plus logical size. A horizontal seam drag saves a new width, but the inline style still declares `inline-size: 240px` after `width`, overriding the dragged size. The seam should visibly resize the root on the axis it owns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: assigned physical size competes with a retained logical size declaration
- confidence: sure

## A fresh ref wrapper can keep tearing down a live layout binding
- where: src/react/container-layout/binding.ts:44 (useElementBinding)
- scenario: Pass an inline `{ current: element }` to the public `useContainerLayout` hook with an auto-measured viewport and an element supplied by a callback ref. Each ResizeObserver delivery sets the viewport, causing a render with a fresh ref wrapper around the same element. The binding then disconnects, clears the viewport and observes again. The newly registered observer delivers another initial size, repeating the cycle. A ref wrapper around the same element should preserve the live observation.
- evidence: read
- severity: medium
- fix: src/react/container-layout/layout.ts
- size: function
- cause: ref wrapper identity controls binding lifetime
- confidence: sure

## A click can activate the new occupant of a slot before React paints it
- where: src/react/affordances.tsx:646 (ClickAffordance)
- scenario: A type-correct strategy uses the stable ID `close-first` and sets its `childId` to the first placed pane. Press the button for A, then reorder the panes so B is first while publication or the React commit is pending. A is still registered, so the release matches the press binding built from the stale button. Live dispatch resolves `close-first` to B and closes it. The click should be refused when the live affordance targets a different pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the press binding is checked against painted props only
- confidence: sure

## A null scroll ref enables scroll-only sizing and zoom effects
- where: src/react/container/store.tsx:130 (StoreContainer)
- scenario: Pass a callback-ref value as `scrollRef`, initially null or reset to null when the external scroller detaches. Viewport measurement falls back to the container's own box. The zoom and overflow branches still treat the scroller as attached. At a scale below one they can change the box's overflow and its parent's layout footprint. With an auto-measured overflowing strategy they can also grow the same box being used as the viewport. The null value should behave the same as omitting the scroll ref.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent null checks for the same scroll input
- confidence: sure

## The tab-stop prop documents a narrower scope than it implements
- where: src/react/container/props.ts:190 (StoreContainerProps)
- scenario: A desktop host sets `affordanceTabStops={false}` to skip the resize handles described by the prop. The shipped minimize button also leaves the tab order, as the desktop affordance tests explicitly expect. A host relying on the prop description can accidentally remove keyboard access to that control. The prop documentation should describe the scope it actually controls.
- evidence: read
- severity: low
- fix: src/react/presets/props.ts
- size: line
- cause: resize-only description for a layer-wide setting
- confidence: sure

## The layout hook misdocuments dispatch-only strategies as inert
- where: src/react/container-layout/layout.ts:64 (ContainerLayout.dispatchAffordance)
- scenario: A custom strategy implements `dispatchAffordance` with a placement proposal and omits `reduce`. The public type comment promises a no-op without `reduce`, but the host applies the proposal to the store or placement control. A consumer implementing or invoking this API needs documentation that describes both strategy hooks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: public comment describes the older reduce-only dispatch path
- confidence: sure

## A sticky icon can erase a resize handle on a window above it
- where: src/react/affordances.tsx:423 (AffordanceLayer)
- scenario: Use a desktop over a grid icon layer with a frozen column and put a resizable window's west or east edge over a frozen icon. The window is painted above the icon by the desktop strategy. The layer still clips the visible resize rect and its padding against the icon's frozen rect, so some or all of the window edge stops accepting a press. A frozen pane should clip a handle only where it actually covers that handle in paint order.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: frozen-pane clipping ignores paint order
- confidence: sure

## An omitted chrome kind can still block a real seam
- where: src/react/container/store.tsx:574 (StoreContainer)
- scenario: Use a chrome map that omits a grid's sticky heading kind but renders its data cells. Scroll a row seam to where the heading would be. The heading is absent from the DOM, but the affordance layer receives its rect from the unfiltered placement map and trims the seam and padded hit target. Only drawn frozen panes should occlude a handle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the affordance layer receives unfiltered placements
- confidence: sure

## Overflow-origin compensation uses the wrong scroll coordinates in a reversed flex scroller
- where: src/react/container-layout/overflow.ts:165 (useOverflowOrigin)
- scenario: Put an overflow-enabled desktop in a horizontal-writing `display: flex; flex-direction: column-reverse; overflow: auto` wrapper and scroll upward to a negative scrollTop. Drag a window above the origin so the layout adds a top margin. The hook treats the scroller as forward and adds the margin delta to its negative scrollTop. If the margin adds 50 pixels to the range, this changes scrollTop by 50 even though the physical anchor needs the same offset. Other windows visibly jump during the drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll direction ignores flex main-axis reversal
- confidence: likely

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

<!-- done: 10 findings, files read: 14 -->
