## A float transfer sizes and positions the incoming pane using the source's temporary placement
- where: src/tear/float.ts:204 (evaluateFloatPlacement)
- scenario: Float a pane into a custom strategy whose hook writes a 300×200 fixed size over the pane's authored 120×90 fixed size. Transfer it with `from` and no new `size` into `warp(desktopStrategy(), [swell(...)])` with a viewport and a nearby pointer. Warp inverts the requested top-left using the 300×200 size in `incoming`. The patch then restores 120×90, so the next layout projects a different top-left from the one requested.
- evidence: read
- severity: medium
- fix: src/tear/metadata.ts
- size: function
- cause: source cleanup is computed after destination placement
- confidence: sure

## An explicit tear size discards the fixed size returned by the destination hook
- where: src/tear/float.ts:257 (evaluateFloatPlacement)
- scenario: A custom float hook declares `keys: ['size']` and returns a fixed size snapped to a 50px grid. Float a pane with `size: { w: 230, h: 180 }`. The hook returns 250×200, but the sized branch deletes its result from placement and omits it from the record. The layout sees the unsnapped preferred size and the record cannot identify the hook's fixed size as described in docs/concepts.md.
- evidence: read
- severity: medium
- fix: src/layout/float-size-record.ts
- size: function
- cause: sized path skips strategy size ownership
- confidence: sure

## An explicit tiled flag makes a same-parent dock select an existing tab as a new arrival
- where: src/tear/dock.ts:51 (docksInPlace)
- scenario: In a `floatingStrategy(stackStrategy)` container, explicitly set `floating: false` on an inactive tab and call `dockNode` with that parent and its strategy to reorder it. The layout already treats it as a tab, but `holdsFloat` sees the key and classifies it as floating. Docking removes the flag and requests stack arrival selection, switching away from the active tab. The same reorder of a tab with the flag omitted leaves selection alone.
- evidence: read
- severity: low
- fix: src/tear/metadata.ts
- size: function
- cause: key presence overrides explicit layer classification
- confidence: sure

## Preserving a wrapper's floating slot drops the pointer used to draw it
- where: src/tear/wrap.ts:122 (placeFloatSlot)
- scenario: Stack an earlier desktop sibling onto a later implicitly positioned sibling in a Warp desktop with pointer-dependent swell. Removing the earlier sibling shifts the later cascade slot, so the wrapper must persist its former drawn position. The slot lookup runs layout with the live pointer, but the hook call omits it. Warp stores the already swelled coordinates as its base position, and the following layout swells them again.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: float hook call omits the layout pointer
- confidence: sure

## Transfers lose a captured measurement when the source stays mounted
- where: src/tear/hosts.ts:134 (holdMeasured)
- scenario: A source group has several panes and the caller's natural-size reader returns a measured size only while the child belongs to the requested group. Float one content-sized pane out, leaving the group in place. The reader returns a size when it is captured, but the arrival hook runs after the membership changes. Since the old parent still exists, the saved size is skipped and the second read returns undefined. The destination hook gets an incoming item without the measurement it needs.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: held measurement is gated by parent removal instead of child departure
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 5 findings, files read: 7 -->
