## An element-only split preview can resize a nested destination
- where: src/react/dnd/useDropPreview.ts:91 (useDropPreview)
- scenario: Set splitPreview="element" on an enclosing Container that resolves a split over the shown pane of a nested stack. Leave that stack's own preview option at its default "layout". The outer resolver leaves no element-mode marker on the split, so the stack sees the target role and opens a layout preview. The pane moves even though the enclosing target requested shade-only. Conversely a nested destination configured with "none" can suppress the shade for an enclosing target that requested it.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/dropIntent.ts
- size: design
- cause: preview mode comes from the drawing host instead of the resolving target
- confidence: sure

## A stationary hover misses a target reattached inside a different shadow root
- where: src/react/dnd/useDropTarget.ts:123 (useDropRegistration)
- scenario: During a drag, detach a registered target from one open shadow root while keeping the same ref, give the mutation observer time to see the removal, and then insert that element under the stationary pointer inside a different already-connected shadow root. The detached registration watches the document and its previous roots. MutationObserver's document subtree does not cover the destination shadow tree, so the target stays out of the current hover until another input happens to resample it.
- evidence: read
- severity: low
- size: design
- cause: disconnected watcher cannot see insertion into a new shadow tree
- confidence: sure

## A display-contents reorder grip can introduce a layout box when it contains text
- where: src/react/dnd/useReorderSources.ts:219 (bindGripDisplay)
- scenario: Use a display: contents handle in a flex toolbar, with a text label and an icon element as children. Binding reorder finds the direct text and sets data-windease-inline-grip, whose stylesheet forces inline-block. The icon and label are now inside one flex item instead of participating directly in the toolbar. The documented behavior is to claim touch on element children and leave bare text for the consumer to wrap. Here the text does not merely miss touch handling. Its presence changes the grip's display and rearranges the toolbar.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: function
- cause: text detection promotes display contents to inline-block
- confidence: sure

## An external stack strip retains a stale active tab after a host-only resize
- where: src/react/dnd/useStack.ts:51 (useStack)
- scenario: Render a tab strip with useStack outside its Container and give a built-in stacked stack enough measured height to show one body. Then shrink the Container until its header bars leave zero body height. The external strip only subscribes to store data, so the host's viewport change leaves activeId set. An unrelated render of the same strip at the same size clears activeId, because the external query now passes the smaller viewport to shownChildren, which returns an empty list below the minimum body height.
- evidence: read
- severity: medium
- size: function
- cause: external projection reads host geometry without subscribing to host updates
- confidence: sure

## A zero-height CSS grid row shifts the insertion hit area for later rows
- where: src/react/dnd/useDropIntentTarget.ts:354 (cssGridTracks)
- scenario: Use a two-column flow grid with three explicit rows sized 40px 0px 40px, a 20px row gap, and two cards explicitly assigned to the third row. The CSS third row begins at y=80 relative to the content box. Filtering out the zero-height row also removes one of its two surrounding gutters from the projected geometry, so the resolver records the third row as y=60 through 100. Both cards still intersect that projected row, so it passes the fallback check. At y=110 over the left half of the first card the resolver falls past the last track and appends instead of inserting before the card.
- evidence: read
- severity: medium
- size: function
- cause: treats authored zero-sized tracks as collapsed auto-fit tracks
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 5 findings, files read: 5 -->
