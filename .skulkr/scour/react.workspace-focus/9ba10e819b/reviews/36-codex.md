## Workspace seams ignore a CSS path used to clip their panes
- where: src/react/workspace-clip-path.ts:128 (clipPathBounds)
- scenario: An ancestor of two workspace roots uses clip-path: path("M 0 0 H 400 V 120 H 0 Z") to expose only its top 120 pixels. Workspace measures both roots at full height and can draw a draggable seam below that crop because the parser discards the path and measure uses the remaining ancestor bounds.
- evidence: read
- severity: medium
- fix: src/react/workspace-measure.ts
- size: function
- cause: unsupported computed path is treated as no clip
- confidence: sure

## Workspace seams crop at the padding edge even when overflow-clip-margin extends it
- where: src/react/workspace-measure.ts:263 (measure)
- scenario: A workspace wraps two roots in an ancestor with overflow: clip and overflow-clip-margin: 12px. The roots can remain visible 12 pixels beyond the padding edge, while the seam and its hit area stop at that edge because the ancestor's clip rectangle is always its padding box.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: function
- cause: overflow clip edge is assumed to equal padding box
- confidence: sure

## A stylesheet-only visibility change never wakes a pending reveal handoff
- where: src/react/reveal-focus.ts:188 (revealAndFocus)
- scenario: A keyboard reveal mounts its pane with visibility: hidden from a stylesheet, and the app changes the text node in that stylesheet to make the pane visible without changing any pane attributes, store state, or element sizes. The initial retry rejects the wrapper. The document observer watches child-list mutations and the scoped observers omit character data, so the pane becomes visible but the handoff expires without focusing it.
- evidence: read
- severity: medium
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: retries omit stylesheet invalidation
- confidence: sure

## Replacing a revealed workspace root strands the handoff on the detached element
- where: src/react/reveal-focus.ts:218 (revealAndFocus)
- scenario: A workspace without a FocusProvider first mounts the revealed root shell, then replaces that shell while loading the focusable descendants, keeping the same store root and lifecycle. The old shell is cached as fallback. Subsequent retries search that detached shell and never discover the visible child under the replacement.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts
- size: function
- cause: cached fallback is never revalidated
- confidence: sure

## Stylesheet flex-basis is dropped when a scrolling container zooms out
- where: src/react/useContainerLayout.ts:757 (zoomedScrollFrame)
- scenario: A scrolling Container in a flex row has a class with flex: 0 0 400px. Zooming its 400px viewport to scale 0.5 inserts a frame that becomes the flex item. The frame copies the computed grow and shrink values but leaves the basis at auto, so the row allocates about 200px and the adjacent item moves. The same flex declaration passed through the style prop preserves the specified 400px basis.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts
- size: function
- cause: computed flex item styles omit flex-basis
- confidence: sure

## A scroll binding loses a ref when the scroll element remounts after a gap
- where: src/react/useContainerLayout.ts:147 (useElementBinding)
- scenario: A Container uses an object scrollRef for a scroll element rendered by a separately updating component. That component removes the scroll element, the old ResizeObserver delivers its detach, and update clears the binding because ref.current is null. The component then mounts a new scroll element without rendering Container. There is no observer left to see the replacement, so the host never receives its scroll offsets.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: design
- cause: ref replacement detection depends on observing the previous element
- confidence: sure

## Zoom-frame item measurements go stale when a stylesheet changes order
- where: src/react/useContainerLayout.ts:584 (observeComputedStyles)
- scenario: A zoomed-out Container is one of several same-sized flex items. A stylesheet edit changes the inner container's computed order using a selector that targets the container box. Order has been copied to the outer frame, so the new rule does not rearrange the row directly. The border and content sizes remain the same and no observed attribute changes, leaving the frame's old order in effect until a separate render or resize.
- evidence: read
- severity: medium
- fix: src/react/stylesheet-watch.ts
- size: function
- cause: computed item styles are tracked via size and element attributes only
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-clip-path.ts
src/react/workspace-measure.ts

<!-- done: 7 findings, files read: 12 -->
