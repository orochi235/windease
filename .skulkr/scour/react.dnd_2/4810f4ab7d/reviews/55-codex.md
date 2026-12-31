## A keyboard move can inherit the policy of a hidden drop target
- where: src/react/dnd/useDropTarget.ts:42 (useDropRegistration)
- scenario: Mount two renderings of one destination ID. The visible rendering has no acceptPolicy, and a later rendering supplies a rejecting policy and is hidden with display: none. Pointer admission excludes the hidden registration and can accept the destination. The keyboard move finds no policy on the controller's available layer and falls back to the store controls, where the hidden rendering's policy still wins. It rejects the same move.
- evidence: read
- severity: medium
- size: function
- cause: store policy registration ignores target availability
- confidence: sure

## A frozen source pane exposes the scrolling row to the insertion hit-test
- where: src/react/dnd/useDropIntentTarget.ts:427 (getDropIntent)
- scenario: In a scrolling grid with a frozen header row, drag one of the header panes within the grid and move over its original slot after regular cells have scrolled underneath. Filtering out the source before finding the front pane makes the scrolling cell the hit. That also skips the frozen-gutter check, even though stickyGutterAt explicitly recognizes the source slot as part of the frozen track. An insertion offer now uses the scrolling row where the corresponding cell probe keeps the frozen track.
- evidence: read
- severity: medium
- size: function
- cause: underlying pane suppresses frozen-track detection
- confidence: sure

## A boxless wrapper makes a single inline flow pane look like a block
- where: src/react/dnd/useDropIntentTarget.ts:386 (getDropIntent)
- scenario: In a flow Container with no flex or grid and no declared axis, use CSS to give its data-node wrapper display: contents and render one inline-block chip inside it. Its measured rect comes from the content, but loneInline checks the wrapper's display. The inferred axis is vertical, so a drag from another container at the left and right halves of the chip offers the same seam when both points share a height. A single pane that directly carries the inline-block box offers separate before and after seams.
- evidence: read
- severity: medium
- size: function
- cause: flow classification uses the wrapper instead of its rendered box
- confidence: sure

## A grip can retain its touch box after the authored pressed style ends
- where: src/react/dnd/useReorderSources.ts:294 (gripDisplayWatch)
- scenario: Style a grip as block normally and inline while :active. While the mouse is down, a pointerover on a descendant or a DOM update triggers a refresh and installs the inline-block repair. Releasing the pointer over the grip restores the authored block display without a pointerover, focus change, or DOM mutation. The repair's important rule keeps the grip inline-block until another refresh, changing its layout after the press. The watcher used for other computed-style bindings already observes press events after the interaction state settles.
- evidence: read
- severity: low
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: grip observations omit pressed-state transitions
- confidence: likely

## Custom drop resolvers receive a failed-cell result on strategies without cell drops
- where: src/react/dnd/useDropIntentTarget.ts:355 (getDropIntent)
- scenario: Share a drop resolver between grid and strip containers. Configure both with drop.cell enabled and have the resolver call resolve() when cell is null, return a cell intent for a cell, and reject undefined as documented. On the strip, Container still supplies the host's cellAt callback, which returns undefined when the strategy has no cellAt. The hook passes undefined through, so the resolver rejects an ordinary strip drop. DropIntentContext promises null for a container without cell drop support.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: unavailable and failed cell probes share one sentinel
- confidence: sure

## An obliquely reversed strip offers the wrong end of its insertion order
- where: src/react/dnd/useDropIntentTarget.ts:401 (getDropIntent)
- scenario: Apply a CSS rotation of 150 degrees to a horizontal strip with two separated panes. The first pane is on screen-right. The resolver handles the rotation as non-quarter, gets a positive measured x scale, and sorts the panes screen-left first. Dropping on the screen-left side past the last pane offers an insertion before that pane, around the opposite side of the pane from the pointer. The two strip ends can be identified in the strip's local coordinates even though the seams are oblique.
- evidence: read
- severity: low
- size: function
- cause: oblique transforms lose main-axis direction in screen midpoint scanning
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts
src/react/dnd/watchDragLocks.ts

<!-- done: 6 findings, files read: 7 -->
