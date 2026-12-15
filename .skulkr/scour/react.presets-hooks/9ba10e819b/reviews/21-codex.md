## A placement publisher can change the unplaced list without notifying the registry
- where: src/react/focus/usePublishGeometry.ts:177 (usePublishGeometry)
- scenario: Two mounted renderers for the same container have viewports that fit one and two children respectively, with three children in the store. Once both have published, refreshing the narrower renderer overwrites the wider renderer's unplaced list even when its own list reference and all its projected rects are unchanged. The second child's live isPlaced answer flips to false without a registry notification, so an existing focus-entry subscriber can keep the previous answer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: change detection compares against the last local write
- confidence: sure

## A Suspense fallback leaves the geometry of its hidden container navigable
- where: src/react/focus/usePublishGeometry.ts:123 (usePublishGeometry)
- scenario: Put one of two positioned roots under a Suspense boundary inside a shared GeometryProvider. An urgent update makes an already visible child suspend, so React hides that root's DOM and displays the fallback while the store nodes remain visible. The layout-effect teardown unregisters the root's measurement, but its root and child entries are cleared only by passive-effect cleanup. The registry keeps reporting rectangles for the hidden panes, even when keyboard navigation refreshes registered measurements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry ownership outlives the layout-effect binding
- confidence: sure

## Window resize can leave nested pane coordinates stale
- where: src/react/focus/usePublishGeometry.ts:108 (usePublishGeometry)
- scenario: A root and its placed child both have fixed dimensions. A media query moves the nested Container inside that child's chrome, for example by changing its left margin when the browser narrows. The window resize handler republishes only the root. Its own rectangle and the child's outer placement are identical, so the nested publisher is neither notified nor measured and useGeometrySource still gives the old descendant coordinates until another refresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize refresh stops at the root publisher
- confidence: sure

## A suspended parent switch invalidates the committed children array
- where: src/react/hooks.ts:32 (useRecords)
- scenario: A component uses useChildren for parent A and starts a transition to parent B, then a descendant suspends. Reading B's children overwrites the shared cache even though A is still on screen. When a separate store update notifies the committed A subscription with A's records unchanged, its snapshot allocates a fresh A array. A dependent effect runs again or a memoized child rerenders despite the documented identity guarantee.
- evidence: read
- severity: low
- fix:
- size: function
- cause: committed and speculative readers share a single-entry cache
- confidence: sure

## Files read

The listed path `src/react/presets.tsx` does not exist at the frozen commit. It was split into `src/react/presets/` in 4bf2f1c9.

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 4 findings, files read: 4 -->
