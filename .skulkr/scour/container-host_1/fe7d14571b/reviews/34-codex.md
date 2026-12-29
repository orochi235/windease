## Intrinsic width stays stale when text assigned to a slot changes
- where: src/container-host/dom.ts:321 (watchIntrinsicWidth)
- scenario: A content-sized pane measures an element inside an open shadow root that contains a slot. Its light-DOM child changes from a short to a long label while the measurement box keeps the same imposed width and line height. The subtree observer stops at the slot and the ancestor observer watches only the light host's direct child list and attributes. No resize or mutation callback remeasures the text, so the pane keeps its old unwrapped width.
- evidence: read
- severity: medium
- fix: src/container-host/ancestry.ts
- size: function
- cause: intrinsic observation follows DOM descendants without following slot assignments
- confidence: sure

## Removing natural-size observation leaves its inline chrome sizes behind
- where: src/container-host/dom.ts:198 (observeNatural)
- scenario: Measure an inner element against a shell with 12px of padding, then release the binding or rebind the same element without a shell. The inline chrome custom properties still contain the old padding, so a measurement box using those properties continues subtracting the former shell extent even after the shell changes or is removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer teardown does not restore CSS properties written by the binding
- confidence: sure

## Observing the page scroller misses ordinary page scrolls
- where: src/container-host/dom.ts:382 (observeScroll)
- scenario: Call `host.observeScroll(document.scrollingElement!)` and scroll the page with the wheel without a pointer binding. The viewport scroll event is dispatched to the document, while the adapter listens for scroll on the scrolling element and for resize on the window. The initial offset is published but subsequent offsets never reach `layout().visible`, leaving a headless sticky renderer or a visibility query at the old position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page scroll listener is registered on the scrolling element instead of the document
- confidence: sure

## A rejected split preview stays rejected when drag-dependent collapse makes it fit
- where: src/container-host/inputs.ts:208 (recheck)
- scenario: Set a vertical split preview with `overflowMode: 'unplaced'` for two panes that each prefer 70px in a 100px-tall slot. Make the target an empty container whose collapse policy gives it 20px only inside the prospective vertical split and only during a drag. The first layout rejects the preview when the second pane is unplaced. Then call `setDrag` with a drag the policy accepts. The live row's collapse answer is unchanged, and the rejected outcome was discarded, so the cache keeps returning the rejected layout even though the same split now fits.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: collapse invalidation tracks only outcomes that already rendered
- confidence: likely

## A new stack preview drops the inactive tab's bar geometry
- where: src/container-host/outcome-preview.ts:353 (previewLayout)
- scenario: Hover a stack drop with `tabs: 'stacked'` over an existing pane and render the tab bars from the layout channels. The new stack's strategy returns a bar for both panes, including the inactive one, but the flattening code visits only the active pane's placement and copies only outer-row channels afterward. The preview reserves two bars and supplies geometry for one. The committed stack supplies both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested channel projection iterates only placements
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
