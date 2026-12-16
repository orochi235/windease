## An unmount inside the gesture's start check leaves the gesture active
- where: src/react/useGesture.ts:30 (useGesture)
- scenario: A host's `refuse` callback synchronously closes the component with React's `flushSync` and returns null. Cleanup cancels an idle gesture, then the original `begin()` resumes and activates the now-unmounted gesture. A caller retaining it can offer and release a target after unmount.
- evidence: read
- severity: low
- size: function
- cause: mount status checked only before the consumer callback
- confidence: sure

## Outer teardown drops still-mounted JSX panes from an inner zone's rehome
- where: src/react/useNodeBinding.ts:371 (useNodeBinding)
- scenario: Put an inner Zone with `rehome` inside an outer Zone and move a Panel declared in a separate branch into the inner Zone. Remove the outer Zone from JSX while the Panel's branch remains mounted. The nested rehome excludes the Panel because it has a JSX owner, and the cascade then deletes its store record. The inner Zone's surviving pane should move to its rehome destination, as an imperative pane or the same JSX pane under a direct inner-Zone teardown would.
- evidence: read
- severity: medium
- size: function
- cause: nested rehome treats every JSX owner as part of the departing subtree
- confidence: sure

## Zoomed scroll frames feed percentage box widths back into themselves
- where: src/react/useContainerLayout.ts:690 (zoomedScrollFrame)
- scenario: Give a scrolling Container a designed viewport, view scale 0.75, and an authored box width of `200%` to extend its chrome beyond its viewport. The percentage resolves against the newly inserted clipping frame. The box observer measures twice the frame width and the frame adopts 0.75 times that measurement, so each observation can grow the frame by another factor of 1.5. The box size should resolve against the host's available width and the scroll frame should reflect that box's scaled footprint.
- evidence: read
- severity: medium
- size: design
- cause: frame size depends on an inner size resolved against the frame
- confidence: likely

## An RTL scroller jumps when right overflow disappears as left overflow grows
- where: src/react/useContainerLayout.ts:878 (compensatedScroll)
- scenario: In a horizontal RTL desktop, scroll to the physical left end of a 400px scroll range (`scrollLeft = -400`). Move a window from far right to left of the origin so the new range is 150px and the origin margin grows by 100px. The browser clamps the old offset to -150 before the hook runs. The hook treats it as the prior scroll position, requests +200 and lands at 0, although preserving the origin is possible at -50.
- evidence: read
- severity: medium
- size: function
- cause: clamp detection assumes the leading margin must shrink when the total range shrinks
- confidence: likely

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 4 findings, files read: 8 -->
