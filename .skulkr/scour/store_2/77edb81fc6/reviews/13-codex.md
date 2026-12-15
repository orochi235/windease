## Cancelling a turn with its original hint leaves the host's layout at the animated angle
- where: src/store/patches.ts:124 (setHints)
- scenario: In an unthrottled store with a ContainerHost on a strip, animate a child's turn from 10 to 90 and read the host layout at an intermediate frame. Set the child's hint back to 10 using setHints. The stored angle changes and the turn stops, but the host keeps its cached intermediate footprint even after the store notification. The parent record is unchanged and wire.ts relies on node.hintsChanged or turn.frame to invalidate for this child edit. The rendered footprint should return to 10 degrees.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: committed-hint equality suppresses the frame event
- confidence: sure

## Wrapping a preferred-size floating pane makes the replacement disappear
- where: src/store/wrap.ts:215 (stackNodes), src/store/wrap.ts:335 (splitInto)
- scenario: In a floatingStrategy(gridStrategy) container, give the onto-pane placement.floating: true and hints.preferredSize of 240 by 160, with no natural measurement. Stack or split a second pane onto it. The replacement copies floating: true but gets no sizing hints. floatingStrategy.sizeOf resolves it to 0 by 0 and layout withholds the wrapper, so neither child appears where the original pane was. The replacement should remain visible in the slot it took over.
- evidence: read
- severity: high
- fix: 
- size: function
- cause: wrapper creation drops the sizing input for the inherited placement
- confidence: sure

## An existing stack selects an arrival that its move listener hides
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: A stack with activeId set to its second visible tab and show: 'dropped' receives a panel through stackNodes. A node.moved listener hides that panel, as in the store's arrival-observer tests. showArrival skips the hidden arrival, but stackNodes then writes its ID anyway. Layout falls back to the first visible tab and switches away from the previously selected second tab. The stack should retain the existing selection when the dropped tab was hidden.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unconditional activation bypasses arrival eligibility
- confidence: sure

## A split erases sizes assigned by observers after a pane has arrived
- where: src/store/wrap.ts:353 (splitInto)
- scenario: A host handles node.moved into the newly registered strip and sets the moved pane's size or share for that strip. It writes while the pane already belongs to the destination. splitInto clears both keys after both move events have run, discarding the new sizing along with the source-relative sizing it meant to remove. Clear the outgoing values before announcing each arrival so the destination's sizing survives.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: source-relative size cleanup runs after arrival callbacks
- confidence: sure

## A move listener can reverse two pinned siblings before source pin repair
- where: src/store/move/settle.ts:57 (settle)
- scenario: Start with source order [moving, unpinned, A, B], with A pinned at 2 and B at 3. Move the first pane to another container and use a node.moved listener to reorder the unpinned sibling to index 2, an operation synchronous observers can perform. The shortened source already has three children, but source pin repair has yet to run. Both held indices resolve to slot 2 during the reorder, so B is treated as free and placed ahead of A. Settle then repairs the pins in this reversed order. Repairing source pins before the observer can reorder would keep A before B.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: design
- cause: source pin repair runs after callbacks can use stale held indices
- confidence: sure

## A stack's fallback skips the tab selected by default
- where: src/store/move/settle.ts:190 (fallback)
- scenario: Configure a stack with fallback: 'next' and no activeId. Its first visible tab A is active by default. Hide A, then show A again. B displays only while A is hidden, then A takes over again because the fallback never recorded B. If activeId had explicitly named A, the same hide/show sequence would keep B active as requested by the fallback.
- evidence: read
- severity: medium
- fix: src/store/fallback.ts
- size: function
- cause: fallback checks only an explicit activeId and overlooks default selection
- confidence: sure

## An arrival destroyed by a move listener still becomes the active tab
- where: src/store/move/settle.ts:218 (showArrival)
- scenario: Move a visible pane into a stack whose second visible tab is active and whose config has show: 'dropped'. A synchronous node.moved listener sends destroy on the pane's lifecycle machine. The destroyed record is still attached until unregisterNode, and showArrival only excludes hidden panes. It selects the destroyed pane, which layout excludes, so the stack switches to its first visible tab. The previous selection should survive a terminal arrival.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: arrival eligibility excludes hidden but accepts destroyed
- confidence: sure

## The hint patch API rejects the library's own typed hints
- where: src/store/store.ts:343 (setHints)
- scenario: Pass a NodeHints value such as a pane preset's sizing and preferredSize object to setHints. The public parameter requires Record<string, unknown>, but NodeHints is an interface without a string index signature. The repository's reconcileHints already has to assert a different type to make this call. The same signature accepts arbitrary values for declared keys, such as a string turn, despite storing them as NodeHints. The API should accept a typed hint patch with explicit undefined for deleting keys.
- evidence: read
- severity: low
- fix: src/store/patches.ts, src/reconcile.ts
- size: design
- cause: open record parameter disagrees with the stored hint schema
- confidence: sure

## Files read

src/store/move/settle.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 8 findings, files read: 8 -->
