## Server-rendering a component that uses useNode throws
- where: src/react/hooks.ts:47 (useNode)
- scenario: Render a Provider with a child that calls useNode(id) using React's renderToString → React throws because useSyncExternalStore has no server snapshot reader, even though the published record is available in the provided store. useRecords already supplies a server reader for useChildren and useRootNodes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot reader
- confidence: sure

## Server-rendering selectors, focus, or activity throws
- where: src/react/hooks.ts:62 (useNodeSelector), src/react/hooks.ts:89 (useFocusedNode), src/react/hooks.ts:112 (useActivity)
- scenario: Server-render a Provider child displaying a selected title, the focused ID, or an activity badge → each hook calls useSyncExternalStore without getServerSnapshot and throws before producing markup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing server snapshot readers
- confidence: sure

## Nested focus geometry can stay at the old origin when an ancestor moves
- where: src/react/focus/usePublishGeometry.ts:57 (usePublishGeometry)
- scenario: A root and nested laid-out zone have stable sizes, and the root's external scroll wrapper scrolls horizontally → the root republishes the nested zone's slot at its new x, but the nested zone does not subscribe to registry changes. Its leaves keep their old x until an unrelated render, so directional navigation across the nested zone boundary compares stale positions.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: function
- cause: render-time registry lookup without a subscription
- confidence: sure

## Root geometry installs viewport listeners without a GeometryProvider
- where: src/react/focus/usePublishGeometry.ts:98 (usePublishGeometry)
- scenario: Mount several laid-out roots without a GeometryProvider → every root installs window scroll and resize listeners and schedules a frame on scroll bursts, although measureRoot immediately returns. The hook promises to be inert without a geometry registry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: viewport effect only checks root status
- confidence: sure

## A root subtracts its external scroll offset twice from focus geometry
- where: src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)
- scenario: Give a root Zone an external overflow wrapper via scrollRef and scroll it down 100 px → getBoundingClientRect already moves the root's document origin up 100 px, and composition subtracts another 100 px from every ordinary child. Keyboard navigation compares the children against other roots at the wrong positions.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/Container.tsx
- size: function
- cause: external scroll counted in both measurement and composition
- confidence: sure

## Children of withheld nested containers stay in the keyboard navigation ring
- where: src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)
- scenario: Put two container Panels with focusable children in a stack and switch tabs → the inactive panel remains mounted with display:none and loses its parent placement. Its own publisher still emits positive-size descendant rectangles, falling back to a zero origin if its own rect is absent. The nodes are still lifecycle-visible, so navigableLeaves admits them and navigation can select a descendant with no visible DOM target.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: function
- cause: descendant publication continues for an unplaced ancestor
- confidence: sure

## Presets reserve layout space for a turned pane but never rotate it
- where: src/react/presets.tsx:1116 (AbsoluteWrapper)
- scenario: Give a strip child hints.turn of 30 degrees under a Zone → strip reserves an enlarged axis-aligned footprint and supplies rect.turn with the drawing size and angle. AbsoluteWrapper draws the child unrotated at the footprint size, while Container draws that same layout output centered at its requested size and angle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rect.turn ignored by preset positioning
- confidence: sure

## A Zone pin deferred by its parent's arrange lock can stay unapplied after unlock
- where: src/react/presets.tsx:589 (Zone)
- scenario: Mount a pinned nested Zone under an arrange-locked root and unlock the root imperatively with stable JSX children → the initial pin is skipped and the nested Zone only listens to its own lock. Under a plain parent with a stable layout context, nothing re-renders the nested Zone to retry the pin. Panel already subscribes to its parent's lock for this case.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing parent lock subscription
- confidence: sure

## Changing a preset strategy prop leaves the old strategy running
- where: src/react/presets.tsx:559 (Zone), src/react/presets.tsx:338 (Panel)
- scenario: Switch an existing Zone or container Panel from registered strip to registered stack through its props → the component tests the new strategy ID against the registry and reconciles its config, but the host resolves the old strategy ID stored by the one-time factory. Children continue laying out as a strip instead of switching to tabs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy ID only written during registration
- confidence: sure

## Promoting a mounted Panel to a container throws
- where: src/react/presets.tsx:340 (Panel)
- scenario: Start with a leaf Panel, then provide its container prop and add a nested Panel in the same render → the layout branch sees the new prop, but the store record never gains container capability because only the one-time factory sets it. The nested Panel throws when it registers against its parent, or config reconciliation throws on the following commit if changed config is applied first without children.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: live prop selects a container branch without promoting the node
- confidence: sure

## A plain flow root publishes child coordinates relative to zero
- where: src/react/presets.tsx:906 (PresetShell)
- scenario: Show two root Zones with hints.render set to flow side by side, each with a child at its top-left → both plain shells publish child geometry through useFlowGeometry but neither publishes a root rect. The flow hook anchors both groups at zero, so the right-hand child has the same reported x as the left-hand child and directional navigation cannot distinguish them.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: plain flow shell has no root origin publisher
- confidence: sure

## A CSS-flow container Panel uses the strategy's drop axis
- where: src/react/presets.tsx:886 (PresetShell)
- scenario: Give a promoted Panel hints.render='flow', a registered grid strategy without config.axis, and a horizontal flex row of children → the host runs in flow mode but drop target setup passes isFlow=false because a layout hook exists. The hit-test defaults to y for grid, so moving horizontally across sibling midpoints does not select the corresponding insert positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout host presence used in place of actual layout mode
- confidence: sure

## A fitted nested Zone disappears from its parent's drop geometry
- where: src/react/presets.tsx:1027 (PresetShell)
- scenario: Place a fitted nested Zone between two siblings in a drop-enabled strip → its data-node is on the inner shell and its immediate parent is the unstamped fit frame. childRectsForContainer only accepts children whose immediate parent identifies the parent strip, so the fitted Zone offers no midpoint or stack/split target to that strip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit frame interrupts DOM ownership markers
- confidence: sure

## Measuring a flow container hides its direct children from DOM harvests
- where: src/react/presets.tsx:1012 (PresetShell)
- scenario: Content-size a container Panel under a strip and let the Panel lay out its own children with CSS flow → MeasuredContent inserts an unmarked div directly above the child shells. childRectsForContainer rejects them because their immediate parent lacks the container marker. Their focus rectangles are never published, and drop hit-tests against the Panel see an empty child list.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: function
- cause: measurement wrapper interrupts DOM ownership markers
- confidence: sure

## Enabling content measurement remounts existing pane content
- where: src/react/presets.tsx:1012 (PresetShell)
- scenario: Toggle a Panel's hints.sizing from absent to { h: 'content' } while its editor or iframe is open → descendants move under a newly introduced MeasuredContent component and are remounted, losing local state or reloading the frame. For a container Panel with explicitly identified nested presets, those descendants can collide with the old still-registered owners before unmount cleanup.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: function
- cause: conditional measurement wrapper changes descendant identity
- confidence: sure

## A Zone drops its title prop under the default kind
- where: src/react/presets.tsx:961 (PresetShell)
- scenario: Pass title='Tools' to a Zone with the default kind → both Zone paths forward the ReactNode, but the shell renders a header only for group and panel, so Tools never appears.
- evidence: read
- severity: low
- fix:
- size: line
- cause: title rendering gated on two kind labels
- confidence: sure

## A root Zone accepts a placement prop that always throws
- where: src/react/presets.tsx:770 (makeReconciler)
- scenario: Spread common pane props containing placement={{ size: { w: 240 } }} onto a root Zone → the public types allow the combination but the reconciler attempts patchPlacement on a node with no membership, throwing during registration after the node has already entered the store.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared binding props allow membership-only data on roots
- confidence: sure

## A partially rendered child list can undo declared sibling order
- where: src/react/presets.tsx:896 (PresetShell)
- scenario: Render memoized Panels A and B under a Zone with order values 1 and 2, then re-render the Zone while changing only A's order to 3 → the shell clears the registry, A reports the new order, and memoized B skips its render. Reconciliation treats B as imperative and appends it after A, although B's declared order of 2 should put it first.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/useNodeBinding.ts
- size: design
- cause: reconciliation assumes every mounted child rendered in the same pass
- confidence: sure

## Click-to-raise is missing from preset chrome
- where: src/react/presets.tsx:994 (PresetShell)
- scenario: Put overlapping, non-focusable group Zones in a desktop Zone with config.raise='click' and click the exposed part of the lower group → the preset suppresses JSX reordering for user-arranged containers but never invokes store.raise on click. The group remains behind the other window. The equivalent Container path has an onClick handler.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preset shell omits click raise dispatch
- confidence: sure

## Imperative panes rendered by a Zone cannot receive roving keyboard focus
- where: src/react/presets.tsx:1131 (AbsoluteWrapper)
- scenario: Register a visible focusable pane imperatively, then display it through Zone.renderImperative with plain text content under FocusProvider → geometry admits it to the navigation ring and the adapter finds its data-node wrapper, but the wrapper has no tabIndex and is not focusable. The model can select it while the DOM caret stays elsewhere.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: imperative wrapper lacks preset focus attributes
- confidence: sure

## A reordered imperative pane stays visible beneath its drag overlay
- where: src/react/presets.tsx:696 (ZoneWithLayout)
- scenario: Render an imperative child through renderImperative in a reorder-enabled Zone and drag it to another slot in that Zone → its AbsoluteWrapper jumps to the prospective rect and remains visible while DragProvider renders the dragged preview. The declarative wrapper gets previewSource and becomes transparent during this same gesture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: imperative wrapper never receives previewSource
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx

<!-- done: 21 findings, files read: 5 -->
