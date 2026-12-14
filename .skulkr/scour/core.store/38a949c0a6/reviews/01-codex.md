## Splitting onto a sibling pinned in the final slot throws after moving both panes
- where: src/store.ts:2124 (splitInto)
- scenario: A root has children [source, onto], with onto pinned at index 1. Split source onto onto. Both now belong to the new strip, the root has one child, and setPinned throws because index 1 is out of range. The transaction retains the new strip and both moves. The inherited pin should follow the replacement into the remaining slot.
- evidence: read
- severity: high
- fix:
- size: function
- cause: reuses the pre-split index after removing a sibling
- confidence: sure

## Splitting a pane onto its auto-pruning parent can leave a partial split
- where: src/store.ts:2070 (splitInto)
- scenario: A nested autoPrune container onto has one child source. Call splitInto(source, onto, { axis: 'x', edge: 'start', id: freshId }). The first move empties and prunes onto. The second move throws NodeNotFoundError after registering the strip and moving source. This input needs to be handled or refused before changing the tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked reverse ancestry across a move that coalesces its source
- confidence: sure

## Stacking a pane onto its auto-pruning parent deletes the onto pane
- where: src/store.ts:2018 (stackNodes)
- scenario: A nested non-stack autoPrune container onto holds only source. Stack source onto onto. The operation moves onto into the new stack, then moves source out of onto. That second move prunes onto and can immediately unsplit the new stack, so the call returns without the promised two tabs and deletes one of the inputs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapping permits a source inside the target that prunes when emptied
- confidence: sure

## Stacking onto a pinned pane displaces a neighboring pinned pane
- where: src/store.ts:1996 (stackNodes)
- scenario: A parent has [onto, neighbor, other], with onto pinned at 0 and neighbor pinned at 1. Stack a source from another parent onto onto. The wrapper is routed past both pins into index 2. Removing onto shifts neighbor to 0 and the wrapper to 1, then clampPins records those swapped slots. The wrapper should take slot 0 and neighbor should retain slot 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the retiring pane's pin still participates in wrapper insertion
- confidence: sure

## Splitting or stacking a celled pane can drop the wrapper's grid cell
- where: src/store.ts:2017 (stackNodes), src/store.ts:2107 (splitInto)
- scenario: A grid child with placement.cell occupies an explicit cell and appears before another child in childOrder. Stack or split a pane from another parent onto it. The wrapper starts with the cell copied, but reordering it from the tail to the onto index calls releaseCell. The wrapper then auto-places in the grid instead of inheriting the occupied cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper insertion uses public reordering that clears grid placement
- confidence: sure

## Split validation and layout can use different axes
- where: src/store.ts:2099 (splitInto)
- scenario: Call splitInto with axis 'x', config { axis: 'y' }, and strict size { w: 300, h: 120 } for two panes whose minimum widths and heights are each 80. The strict horizontal calculation fits, then config overrides the new strip to vertical, where the two 80px height floors cannot fit. The rendered split must use the axis checked by strict.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: config spread overrides the explicit validated axis
- confidence: sure

## Moving a pane can leave stale focus memory or erase another pane's memory
- where: src/store.ts:863 (settle)
- scenario: Focus a tab in root A, then focus another root and move the now-blurred tab from A to root B. A still remembers the departed tab, and focus succession can later choose that tab in B through A's remembered-child fallback. Conversely, when focus stays in A, moving an unrelated child out of one of A's nested groups clears A's memory of the still-present focused tab. Cleanup must check which remembered descendants actually departed each ancestor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clears the globally focused id instead of validating each ancestor's remembered descendant
- confidence: sure

## Unregistering a node never transitions its lifecycle to destroyed
- where: src/store.ts:479 (detachAndRemove)
- scenario: Keep the Node returned by createNode or subscribe to its lifecycle, show it, then unregister it or cascade-destroy its parent. The record disappears from the store, but its lifecycle stays visible and observers never receive destroy. The lifecycle guide promises the terminal state on unregister.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal deletes the record without sending the lifecycle transition
- confidence: sure

## Repeating a lifecycle request throws despite the documented no-op behavior
- where: src/store.ts:1594 (showNode), src/store.ts:1616 (hideNode)
- scenario: Two host controls both request that an already-visible pane be shown, or that an already-hidden pane be hidden. The second call throws illegal-transition. The showing and hiding guide explicitly tells host code these calls are safe without checking current state.
- evidence: read
- severity: medium
- fix: src/guide/03-01-showing-and-hiding.stories.mdx, src/guide/08-01-lifecycle.stories.mdx
- size: line
- cause: the store converts a refused machine send into an exception
- confidence: sure

## Focus transition listeners can leave two nodes focused
- where: src/store.ts:1810 (#focusInner)
- scenario: A host listens for focus entering a group and forwards it to its first editor with focusNode. When the group's focused event fires, focusedIdTruth still names the previous node or is null. The nested call focuses the editor without blurring the group, and the outer call then writes the group's id as the global focus. Both machines stay focused and a serialized snapshot can fail multi-focus validation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: emits the focus event before committing the global focus holder
- confidence: sure

## A grid drop at the same child-order index leaves the old cell in place
- where: src/store.ts:560 (moveNode), src/store.ts:791 (moveNodes), src/store.ts:954 (reorderInParent)
- scenario: A one-child grid has its pane explicitly celled at column 2. Drop it into the grid's ordinary insertion flow at index 0. Its child-order index remains 0, so no cell is cleared and the pane remains at column 2 instead of flowing from the first cell as documented.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equates an unchanged order index with an unchanged grid placement
- confidence: sure

## A batch can straddle a pin even when a contiguous run fits after it
- where: src/store.ts:782 (moveNodes)
- scenario: The destination has [a, b, pin, c], with pin held at index 2. Move two panes in from another parent at index 1. The helper takes free indices 1 and 3, so the pin splits the batch, even though consecutive slots 3 and 4 are available at or after the requested index. moveNodes promises a consecutive run.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: slices the list of free slots without checking adjacency
- confidence: sure

## Updating an array-shaped strategy config turns it into a plain object
- where: src/store.ts:1324 (updateContainerConfig)
- scenario: A custom strategy takes a JSON-safe array of track widths as its config. Start it at [100, 150, 200] and update with [120, 180]. The call passes a plain object with numeric keys to the strategy and retains the old third entry, so array operations fail or the strategy sees an obsolete track.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the merge predicate treats arrays as record patches
- confidence: sure

## Disabling pinning clears pins through an arrange lock
- where: src/store.ts:1505 (setAllowsPinning)
- scenario: A host locks a container's arrangement while its toolbar pane holds a slot. unpin(toolbar) correctly throws, but setAllowsPinning(parent, false) clears that same pin and emits node.pinnedChanged while the parent stays locked. A later insert can displace the toolbar even though the arrange lock guards unpinning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the bulk pin-removal path omits the parent's arrange guard
- confidence: sure

## Registration can introduce a pin in a container that disallows pinning
- where: src/store.ts:356 (registerNode)
- scenario: Register a child created with placement { pinned: 0 } under a container created with allowsPinning: false. getPinnedIndex returns 0 and raise treats the pane as immovable, although setPinned refuses that container and moveNode would clear the same carried pin at entry. Even in a pin-enabled container, registering after another child can record a pin whose index differs from the appended position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registration appends raw placement pins without applying the container policy
- confidence: sure

## A turn chained from its final angle update is canceled
- where: src/store.ts:1210 (tick)
- scenario: An animation listener sees node.hintsChanged reach 90 degrees and calls turnTo on the same card for a return to 0. turnTo replaces the pending entry and emits turn.started. The original tick then calls endTurn by id, deleting the newly scheduled return and reporting no pending animation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: completion deletes the current entry after synchronous callbacks can replace it
- confidence: sure

## StoreEvents describes synchronous truth transitions as published events
- where: src/store.ts:44 (StoreEvents)
- scenario: With lifecycle dwell configured, subscribe to node.transitioned to read the newly published node on a visibility change as the interface documentation suggests. The event fires during showNode or hideNode and getNode can still return the old lifecycle. The throttling design and story rely on the events being synchronous truth notifications.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the event interface documents the wrong timeline
- confidence: sure

## The unsplit API comment denies the automatic collapse the store performs
- where: src/store.ts:1923 (unsplit)
- scenario: A host follows the API comment and calls unsplit explicitly after moving a child out of a two-child group created by splitInto. The move has already invoked unsplit through coalesceParent, so the documented follow-up call fails with NodeNotFoundError. The comment needs to describe the autoUnsplit flag and its trigger.
- evidence: read
- severity: low
- fix:
- size: line
- cause: API documentation predates automatic coalescing
- confidence: sure

## Layout sees live child visibility while the child's publication is held
- where: src/store.ts:270 (getChildren)
- scenario: Attach a ContainerHost to a visible root with two visible panes and set lifecycle dwell. Hide one pane and read the host's invalidated layout before its dwell ends. The adapter enumerates getChildren and filters by each live lifecycle, so it drops that pane and reflows the other while getNode still shows the pane as visible. The layout should consume the same published records as the renderer.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/container-host.ts
- size: design
- cause: the layout selector reads truth while the rest of the host reads published nodes
- confidence: sure

## Files read

src/store.ts

<!-- done: 19 findings, files read: 1 -->
