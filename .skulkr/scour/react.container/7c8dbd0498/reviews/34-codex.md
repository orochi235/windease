## Same-named chrome handlers share a hook slot when the handler changes
- where: src/react/NodeRenderer.tsx:44 (resolveChrome)
- scenario: Two modules each export a named Panel chrome handler, one using a state hook and the other using state plus an effect. An app toggles the handler for the same panel kind and ID. Both handlers generate the same React key and ChromeSlot calls them as ordinary functions, so React sees a changed hook sequence in one mounted component and throws. The replacement needs its own hook state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: function names used as handler identity
- confidence: sure

## Buried strip panes can fail to arm when store publication lags the pointer
- where: src/react/AffordanceHandle.tsx:312 (advanceBury)
- scenario: In a throttled store, drag a neighbor-resize strip seam configured with overshoot hide. Start 20px from the floor and make a series of 5px pointer moves that reach the floor and then exceed the bury threshold before the store publishes. The resize dispatch can reach the floor in truth, but the handle still subtracts the original 20px of remaining travel from every 5px move, so the push never arms and a quick release leaves the pane visible. The travelled distance must be tracked across samples while the displayed bounds lag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-sample overshoot subtracts stale remaining travel
- confidence: likely

## Sideways drags cannot resize a seam inside a quarter-turned pane
- where: src/react/AffordanceHandle.tsx:416 (movePointer)
- scenario: Use the documented strip hints.turn of 90 degrees on a pane whose chrome hosts a nested Container with a vertical-axis strip and resize affordances. Its horizontal screen motion is local vertical motion. Drag sideways along that visual resize axis and the handler sends dy=0 because it scales the screen axes independently. The nested strip should receive local-axis movement and a local grab position.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: axis-aligned conversion on a rotated ancestor
- confidence: sure

## A keyboard resize can dispatch into a replacement seam before React displays it
- where: src/react/AffordanceHandle.tsx:659 (onKeyDown)
- scenario: A custom strategy reuses a seam ID for the active pair of panes. A host shortcut changes the active pair in a capture-phase key listener and an arrow key reaches the still-rendered handle before the next React commit. The keyboard handler checks the old rendered affordance, then dispatches by ID without the live participant guard used by pointer moves. The host resolves the ID against the new layout and writes sizes to the replacement pair. It should reject the key on the stale handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard dispatch omits live participant validation
- confidence: sure

## Slotting panels after mount can leave a preset’s child order stale
- where: src/react/ParentContext.tsx:156 (useChildRegistry)
- scenario: A Zone has two Panel children in a custom element's light DOM. The custom element initially has an empty open shadow root, then independently adds two named slots in the reverse order of the light-DOM panels. Before assignment, the panels' composed ancestry never enters that shadow root, so the registry observes only the Zone. Adding the slots generates mutations only inside the shadow root, and the Zone keeps its prior child order despite the changed composed order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shadow observation requires an already assigned child
- confidence: sure

## Passing a null scroll element disables automatic viewport measurement
- where: src/react/Container.tsx:470 (StoreContainer)
- scenario: A host uses an Element | null value from a callback ref for the optional scroll wrapper. With no wrapper selected, the host passes null and omits the fixed viewport. Container forwards null as the viewport element, so the host's viewport stays null and a placed Container renders none of its normal panes despite having a sized box. With no scroll element available, it should measure its own box as it does when scrollRef is omitted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: null scroll element treated as a viewport override
- confidence: sure

## Replacing a node under the same ID can retain the previous node’s chrome state
- where: src/react/NodeRenderer.tsx:89 (NodeRenderer)
- scenario: A host replaces a panel with a new panel of the same kind and ID in one store transaction, unregistering the old node and registering and showing the new one. React sees one committed update, and ChromeSlot has the same store, ID, and handler key, so local state such as the old pane's unsaved editor input survives on the new node. The chrome should remount when the lifecycle identity is replaced.
- evidence: read
- severity: low
- fix:
- size: function
- cause: renderer key omits node incarnation
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 7 findings, files read: 6 -->
