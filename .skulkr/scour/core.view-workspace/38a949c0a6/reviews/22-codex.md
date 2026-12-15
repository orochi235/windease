## Restoring an emit spy silently disconnects a still-active event recorder
- where: src/test-utils/record-events.ts:36 (recordEvents)
- scenario: Install vi.spyOn(store.events, 'emit'), start a recorder, register a node, then restore the spy while continuing to use the recorder. The restoration replaces the forwarding method with the original method. Subsequent registrations go missing from the log until a new recorder is created, so an assertion that no event fired can pass incorrectly even though stop() was never called.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: design
- cause: capture depends on replacing a method owned by the spy
- confidence: sure

## Importing the core reads browser storage
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import the store or core in a browser with no WINDEASE_TRACE override. Module initialization reads localStorage even if the caller only uses the headless API. Browser persistent storage access belongs at the adapter boundary under the core's DOM independence rule.
- evidence: read
- severity: low
- size: design
- cause: browser configuration runs during core initialization
- confidence: sure

## Inverting a rotated bounding box inflates flow split previews
- where: src/view-dom.ts:364 (contentRectMapper)
- scenario: Drag a split preview onto a 100 by 100 flow pane inside a container rotated 45 degrees. Container's FlowSplitPreview supplies the pane's screen bounding box, about 141 by 141. Taking the bounds again after inverse rotation yields a 200 by 200 layout box, and drawing it in the rotated container shades outside the pane. The mapper needs the pane geometry before it was flattened into an axis-aligned screen rectangle.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: design
- cause: inversion after discarding the transformed corners
- confidence: sure

## SVG drop targets map scaled screen points using the HTML wrapper's scale
- where: src/view-dom.ts:230 (elementTransform)
- scenario: Register an SVG group as a drop target through DragController.registerDropTarget. Its 200px-wide SVG has a 100-unit-wide viewBox and sits in an unscaled HTML wrapper. A pointer 40 screen pixels from the group's origin maps to 40 instead of 20 in the group's coordinates. The positive axis-aligned path uses the HTML wrapper's scale and misses the SVG viewBox mapping.
- evidence: read
- severity: low
- size: function
- cause: SVG viewport transform omitted from the element frame
- confidence: sure

## A workspace pane dragged to zero loses the seam needed to reopen it
- where: src/workspace.ts:306 (constrainSeam)
- scenario: Resize a borderless sidebar with the default zero floor all the way to zero in a flex workspace. The next measurement has width 0 and positive height. The pane stays visible in the store at a saved width of 0, but its resize handle disappears and subsequent dispatches are ignored. A drag back toward the interior should reopen it. With overshoot set to hide, the same guard also prevents committing a hide once the zero-width measurement arrives.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: an intentionally collapsed pane is indistinguishable from a clipped endpoint
- confidence: sure

## Workspace seams on different axes share a dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: Declare x and y seams for the same pair in a responsive workspace that switches from side by side to stacked. In the stacked layout, only the y seam resolves. Dispatch still picks the first declaration by ID, so with the x seam listed first the visible y handle never resizes anything. The rendered handle should route to its own axis regardless of declaration order.
- evidence: read
- severity: medium
- size: function
- cause: seam identity omits the axis
- confidence: sure

## Files read
src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 6 -->
