## The React gesture adapter drops interruptible commit
- where: src/react/useGesture.ts:34 (useGesture)
- scenario: A React consumer passes interruptibleCommit: true and its commit callback runs an admission step that calls gesture.cancel when the target becomes invalid. The wrapper never forwards the option, so Gesture.cancel ignores the cancellation while committing, unlike the same options passed directly to Gesture.
- evidence: read
- severity: medium
- size: line
- cause: incomplete forwarding of GestureOptions
- confidence: sure

## Rehome moves an explicitly parented pane that is unmounting in the same commit
- where: src/react/useNodeBinding.ts:355 (useNodeBinding insertion cleanup)
- scenario: Render a Zone with rehome and then a sibling Panel with parentId set to that Zone. Remove both together, with the Zone first in JSX. The Zone cleanup still sees the Panel in childOrder but its JSX ancestry does not include the Zone, so it moves the Panel to the destination before the Panel cleanup deletes it. The destination sees a spurious arrival and can run its landing hook. Only surviving panes should arrive regardless of sibling order.
- evidence: read
- severity: medium
- size: design
- cause: JSX ancestry alone cannot identify sibling bindings unmounting later in the commit
- confidence: sure

## A hidden Suspense subtree can start another gesture through a retained handle
- where: src/react/useGesture.ts:26 (useGesture)
- scenario: A parent retains its child's Gesture handle, as in the hook's retained-handle tests. An urgent update suspends the child and commits the fallback. Layout cleanup cancels the current gesture, but the insertion effect stays mounted. The parent can now begin, arm, and release a fresh gesture through the retained handle while the child is still hidden, invoking the hidden child's commit.
- evidence: read
- severity: medium
- size: function
- cause: gesture admission tracks insertion lifetime instead of layout connectivity
- confidence: likely

## Class-authored trailing margins disappear from a zoomed scroll frame
- where: src/react/useContainerLayout.ts:752 (useZoomedScrollFrame)
- scenario: Give a scrollable desktop a class with margin-right: 24px and margin-bottom: 12px, then zoom it from scale 1 to 0.5. The class remains on the now-absolute inner box and the frame accounts only for class-authored left and top margins. Right and bottom margins no longer contribute to the surrounding layout or scroll footprint. The same margins passed in the style prop are preserved on the frame.
- evidence: read
- severity: low
- size: function
- cause: incomplete transfer of stylesheet margins to the outer footprint
- confidence: sure

## Scroll-origin compensation uses an obsolete range after independent content growth
- where: src/react/useContainerLayout.ts:846 (useOverflowOrigin)
- scenario: A fixed-size scroller contains a zoomed desktop and independently updating content. That content grows and expands the horizontal scroll range from 100px to 300px without resizing the scroller or rerendering the desktop. Scroll to 300px, then move the desktop window that contributes 100px of leading overflow inward, shrinking the range to 200px. The browser clamps to 200px before the effect, and the stale recorded range of 100px prevents clamp recovery. Compensation subtracts the margin again and jumps to 100px instead of preserving the viewport at 200px.
- evidence: read
- severity: low
- size: function
- cause: scroll events record offsets without refreshing the corresponding ranges
- confidence: likely

## A destroyed child makes a rehoming preset fail to unmount
- where: src/react/useNodeBinding.ts:396 (useNodeBinding insertion cleanup)
- scenario: Register an imperative child in a JSX Zone with a live rehome destination. Send destroy directly to the child's registered lifecycle, as the binding tests do for a destination, then remove the Zone from JSX. The still-registered destroyed child remains in childOrder and is included in the rehome move. moveNodes rejects destroyed sources even with force, so cleanup throws and rolls back the unregister after the binding has removed its owner entry. The live children should rehome and the destroyed child and its Zone should be unregistered.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: rehome includes records whose lifecycle forbids moves
- confidence: sure

## A Suspense reveal can leave the container host without its React subscription
- where: src/react/useContainerLayout.ts:243 (useDropContainerLayout)
- scenario: Mount a container, hide it by committing a Suspense fallback, then reveal the same subtree. Suspense disconnects the layout effect, which calls host.destroy and clears its listeners. The useSyncExternalStore subscription uses unchanged dependencies and stays mounted across the fallback. On reveal, the layout effect reattaches the same host, but the removed subscription is not restored. A later viewport observer update can change the host snapshot without rerendering the container.
- evidence: read
- severity: medium
- size: function
- cause: layout cleanup destroys listeners owned by a passive subscription
- confidence: likely

## A zoomed scroll frame keeps stale class-authored grid placement after a breakpoint
- where: src/react/useContainerLayout.ts:779 (useZoomedScrollFrame)
- scenario: A stylesheet changes the desktop box's grid-column from 1 to 2 at a viewport breakpoint while its fixed dimensions stay the same. When zoomed out, the wrapper uses the previously sampled grid-column. Only the inner box's border and content sizes are observed, and a CSS-only breakpoint needs no React commit. The visible desktop stays in the old column until another update rereads computed styles.
- evidence: read
- severity: low
- size: function
- cause: frame item styles are sampled only on React commits and size changes
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 8 findings, files read: 8 -->
