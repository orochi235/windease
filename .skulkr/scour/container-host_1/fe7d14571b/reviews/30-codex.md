## A drag-dependent collapse leaves ancestor sizing constraints cached
- where: src/container-host/inputs.ts:136 (collapseKey)
- scenario: An outer strip contains a nested horizontal strip with an ordinary pane with a width floor and an empty dock. The collapse policy holds the dock at 20px normally and opens it when a drag can land there. Call setDrag after reading both layouts. The inner host sees its dock's collapse answer change, but the outer host compares only the nested strip's own collapse and resize lock. It keeps the old derived minimum width, including the 20px, even though a fresh outer layout and the live seam dispatch derive the new floor from the open dock.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: cache key omits derived limits
- confidence: sure

## Destroying a host during attach leaves new store subscriptions installed
- where: src/container-host/host.ts:92 (attach)
- scenario: A headless binding attaches a detached nested host whose child filter excludes every child. The parent uses a collapse policy, has already read its layout, and its subscriber destroys the nested host when the parent slot collapses. Registering the nested focus host synchronously runs the parent's recollapse and subscriber before that registration's unsubscribe has been pushed. Destroy misses it, and wire then goes on to install additional subscriptions on the destroyed host. The stale focus registration can keep the parent slot collapsed, and reattaching adds another set of registrations.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: synchronous notification before registration is owned
- confidence: sure

## A natural-size binding made before mount misses its new ancestry
- where: src/container-host/ancestry.ts:42 (createAncestryWatch)
- scenario: A DOM consumer calls observeNatural with max-content width on a detached measurement element, then mounts it inside a fixed-width pane. Inserting the element changes the new parent's child list, which was never watched. The first ResizeObserver measurement reads the new size but never refreshes the ancestry watch. A subsequent class change on the new ancestor that changes the text's unwrapped width while its wrapped box stays the same therefore leaves the natural width stale.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: ancestry only refreshed from existing observed nodes
- confidence: sure

## A flattened split preview loses the paint order inside the new group
- where: src/container-host/outcome-preview.ts:341 (previewLayout)
- scenario: Register a custom strip strategy that places both panes in an overlapping split with the first pane above the second, using different rect z values. A split preview runs that strategy but gives both panes the enclosing slot's z. The host loses the strategy's relative paint order while previewing, even though the group installed by the drop uses it. Flattening needs to preserve the inner order within the slot's outer layer.
- evidence: read
- severity: low
- fix:
- size: design
- cause: enclosing depth overwrites inner depth
- confidence: sure

## A stationary hand-set preview can retain a detached landing host's answer
- where: src/container-host/compute.ts:77 (currentLayout)
- scenario: Use two hosts for the same target with different child filters and a strategy whose land hook sizes arrivals from the resident count, as in the held-preview test. Read the first host's hand-set preview while the second host is attached, then destroy the second host and read the first host again without moving the cursor. With no measured children, the detach changes neither the store nor a natural size. The first host returns its cached preview with the second host's resident count. The trial would detect the changed host if it ran, but a new cursor sample is needed to get past the layout cache.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/dnd/hand-preview.ts
- size: design
- cause: cached layout bypasses trial input validation
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 5 findings, files read: 7 -->
