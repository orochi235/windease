## A drag from a modal dialog can drop into the inert page behind it
- where: src/react/dnd/useDropTarget.ts:21 (eligibleElement)
- scenario: Open a native modal dialog containing a drag handle, then drag over a registered background container outside the dialog. The browser makes the background inert without adding an inert attribute. The hook leaves the background registration eligible, and the engine can select it from its bounds even when it is the only registered target under the pointer. A drop can move the pane out of the modal into the inert page.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: implicit modal inertness is absent from target eligibility
- confidence: sure

## Live stylesheet edits leave reorder grips in the wrong display mode
- where: src/react/dnd/useReorderSources.ts:403 (bindGripDisplay)
- scenario: A React theme updates the text of an existing style element in the document head to make a marked handle display inline. The head is watched without subtree observation, and the tree-wide observer watches attributes only. The handle remains without its inline-block marker, so the browser can consume a touch as scrolling despite the grip's touch-action rule. The reverse edit can leave the forced inline-block display in place.
- evidence: read
- severity: medium
- size: function
- cause: stylesheet content mutations fall outside the observer
- confidence: sure

## A mounted grip accumulates callbacks for undefined custom elements it no longer observes
- where: src/react/dnd/useReorderSources.ts:240 (watchUpgrades)
- scenario: A long-lived reorder wrapper displays widgets from successive plugin versions, each with a different custom tag before its script loads. Removing a widget before it defines leaves the wrapper's watcher in that tag's waiting set and the waiting set in the watcher's joined set. Later definitions refresh a wrapper that no longer renders those tags. With successive missing scripts, the active watcher's subscriptions keep growing. The shared per-name entry can remain for deduplication while the stale per-grip subscriptions are removed.
- evidence: read
- severity: low
- size: function
- cause: upgrade subscriptions are reconciled only on definition or disposal
- confidence: sure

## An external tab strip drops hidden-slot inputs when it projects the stack layout
- where: src/react/dnd/useStack.ts:118 (useStack)
- scenario: Register a custom stack strategy that uses the declared layout input's hidden slots to select the visible tab next to a hidden pane. Hide a pane while two other tabs remain visible. ContainerHost supplies the hidden slot and draws the neighbor, while an external useStack strip sends only visible children into layoutRow. The projected layout receives no hidden slot and can mark a different tab active.
- evidence: read
- severity: low
- size: line
- cause: filtering children before the adapter collects hidden slots
- confidence: sure

## Wrapped-layout drop resolution discards the front pane's insertion-band answer
- where: src/react/dnd/useDropIntentTarget.ts:995 (flowDropResolver)
- scenario: In a wrapping flex row with stackOnDrop enabled, two 100px panes overlap by 60px due to a negative margin, with the later pane B painting in front from x=40. Move an incoming pane to x=45 within both panes. B's start band resolves to insert before B, but that answer is discarded and the row's midpoint scan returns before A, whose midpoint is x=50.
- evidence: read
- severity: medium
- size: function
- cause: only stack and split answers survive the painted-pane hit test
- confidence: sure

## A visible descendant cannot supply drop geometry for its visibility-hidden boxless pane
- where: src/react/dnd/useDropIntentTarget.ts:449 (drawnNodes)
- scenario: A CSS flow container uses a display: contents pane with visibility: hidden and a child that explicitly sets visibility: visible, a CSS pattern for showing only part of a pane. The child is drawn, but the pane is rejected before its rendered children are collected. Insertion skips its position, and structural drops cannot aim at the visible child as part of that pane.
- evidence: read
- severity: low
- size: function
- cause: treating inherited visibility as subtree-wide suppression
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
