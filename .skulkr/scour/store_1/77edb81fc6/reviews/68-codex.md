## Dropping into the first slot loses the stack's previous implicit selection
- where: src/store/container.ts:259 (selectArrival)
- scenario: A stack with fallback: 'recent', show: 'dropped', no activeId, and visible tabs A and B displays A. Move visible X from another container into slot 0. Selection runs after the insertion and reads X as both the former and next shown tab, so it never records A. Put B before A while X is active, then remove X. The stack displays B by order even though A was the last tab shown before X.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: design
- cause: previous tab read after modifying child order
- confidence: sure

## Selecting a hidden tab removes it from recent history even when it never opens
- where: src/store/container.ts:70 (shownTab)
- scenario: In a recent-fallback stack, A is shown first, then select B and C. Hide background tab B and preselect B with updateContainerConfig, then select D while B is still hidden. The stack actually shows C continuously until D is selected, but the preselection treats B as shown, deleting B from recentIds. Show B again with D still active, then remove C and D. Fallback picks A even though B was the more recently shown eligible tab.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: named tab treated as visible regardless of lifecycle
- confidence: sure

## An arrival writes its selection to the wrong config when only another view admits it
- where: src/store/container.ts:259 (selectArrival)
- scenario: Attach a plain stack view, then a floating-over-stack view of the same container, with show: 'dropped' in both the top-level and inner config. After the build window, register and show B with placement.floating true. The plain view admits B as a tab, so the combined includes check accepts the arrival. The write nevertheless uses the newer floating view's nested config patch. B floats there, and the plain view keeps displaying its old tab. Explicit setActiveChild resolves the view that actually admits the tab and succeeds.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: admission and config patch use different views
- confidence: sure

## A flow pane already on top acquires a new rank because of an undrawn sibling
- where: src/store/focus/focus.ts:145 (raisedRank)
- scenario: Render a flow Container with a ChromeMap for the kinds of A and B, but no handler for later sibling C. All three nodes are visible in the store and have default ranks. The renderer paints B on top of A and omits C. Calling store.raise(B) nonetheless writes rank 1 and emits node.placementChanged because it counts C as a peer even though C has no paint depth in that view.
- evidence: read
- severity: low
- fix: src/react/container/store.tsx
- size: design
- cause: rank calculation omits host admission for flow
- confidence: sure

## Recorded strategy-change events lose their previous strategy context
- where: src/store/events.ts:315 (carryEventContext)
- scenario: Use recordEvents to capture a container.strategyChanged event from setStrategy, as the structural observer tests do. beforeStrategyChange returns the original node for the delivered payload but returns undefined for the recorded payload of that same event. The copy loop transfers the other event contexts and omits strategyOrigins.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing strategy context in copy enumerator
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 5 findings, files read: 6 -->
