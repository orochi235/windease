## A workspace reveal keeps searching a detached root after it is replaced
- where: src/react/reveal-focus.ts:218 (revealAndFocus)
- scenario: Without a FocusProvider, reveal a workspace root whose wrapper mounts before its focusable pane resolves Suspense. If the host replaces that wrapper while keeping the workspace and store node alive, the handoff retains the original fallback and searches its detached subtree. The pane in the replacement wrapper never receives focus.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fallback identity cached without checking connectivity
- confidence: sure

## Reveal focus ignores stylesheet changes that make the target visible
- where: src/react/reveal-focus.ts:194 (revealAndFocus)
- scenario: Reveal a pane whose wrapper is initially hidden by a rule in an existing document-head style element. If a host updates that element's text node in place while the handoff waits, the pane becomes visible without a store publication or a watched mutation. The request times out instead of moving focus to the newly visible wrapper.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reveal observer excludes stylesheet text mutations and load events
- confidence: sure

## Document-body stylesheet loads leave workspace seam geometry stale
- where: src/react/stylesheet-watch.ts:49 (watchStylesheets)
- scenario: Load a stylesheet from a body-mounted link while a workspace is already mounted. A rule that changes a clipping ancestor's clip-path without resizing or mutating that ancestor should update the seam's hit area. Workspace follows its shadow scopes and the watcher adds only the head, so the link load misses all its listeners and the old hit area stays until an unrelated refresh.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: document stylesheet watch limited to head
- confidence: sure

## Path clips leave a workspace resize handle active outside the visible pane
- where: src/react/workspace-clip-path.ts:128 (clipPathBounds)
- scenario: Set a workspace pane's clip-path to a CSS path describing a rectangle over only its top half. The parser returns undefined for path(), and workspace measurement drops that clip entirely. The seam's lower half remains visible and interactive although the pane beside it is clipped away.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: path shapes have no bounds implementation
- confidence: sure

## A reveal abandons focus before suspended declarative children can register
- where: src/react/reveal-focus.ts:250 (revealAndFocus)
- scenario: Reveal a workspace root with no focus capability of its own. Its wrapper appears immediately, but the first child Panel is behind a Suspense boundary and has yet to register. The empty store subtree makes the handoff cancel immediately. When the Panel registers and paints within the handoff interval, focus stays on the workspace wrapper.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: current absence of focusable descendants treated as permanent
- confidence: sure

## Overflow compensation can use an obsolete writing direction
- where: src/react/useContainerLayout.ts:584 (observeComputedStyles)
- scenario: A scroll container inherits direction from a stylesheet and its layout box declares marginInlineStart. Switch a stylesheet rule from LTR to RTL without changing the element's size or any ancestor attributes. The cached axes still treat marginInlineStart as the left margin, so the generated leading overflow margin and scroll correction are skipped even though the authored margin now occupies the right side.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: computed-style watcher omits stylesheet changes
- confidence: sure

## A zoomed scroll frame discards a stylesheet flex basis
- where: src/react/useContainerLayout.ts:760 (zoomedScrollFrame)
- scenario: Put a scroll-enabled Container in a flex layout and give its class a flex-basis of 400px. Zoom out below scale 1. The new outer flex item gets flexBasis auto, while the class remains on the absolutely positioned inner box. The basis stops affecting the parent flex layout even though the other computed flex item properties are carried over.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: computed flex-basis omitted from item style transfer
- confidence: sure

## Workspace seams are cut short inside overflow-clip margins
- where: src/react/workspace-measure.ts:263 (measure)
- scenario: A workspace root extends 12px past a containing ancestor with overflow: clip and overflow-clip-margin: 16px. The pane remains visible in that band, but its resize handle ends at the ancestor's padding edge because measurement intersects the padding box without the clip margin.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: overflow clip edge approximated by the padding box
- confidence: sure

## Deferred rehome cleanup can orphan both registrations after a Provider store swap
- where: src/react/useNodeBinding.ts:428 (useNodeBinding)
- scenario: Render a rehoming Zone with a separately mounted Panel pointing at it via parentId, then switch the Provider to a second Store while retaining the JSX. The old Zone cleanup can defer to a microtask because that separately mounted child is still present. The new Store's insertion effect registers the Zone and replaces mountedLifecycle.current. When the old cleanup runs it compares the old record against the new lifecycle, skips unregistering it, and clears the lifecycle ref that identifies the new record. The new binding can then neither reconcile nor unregister its record.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: delayed cleanup reads and clears a lifecycle ref shared across effect instances
- confidence: likely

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

<!-- done: 9 findings, files read: 12 -->
