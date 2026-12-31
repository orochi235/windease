## A mounted root makes its already-drawn descendants look newly shown

- where: src/focus/revealed.ts:151 (undrawnGeometry)
- scenario: A headless host lays out the visible children of a root left in its initial mounted state, which is a supported way to render the subtree. Move the focused pane into a visible dock under that root. If undated geometry says the dock has a zero-width box while the strategy projection says open, drawnBranch classifies the unchanged root as never drawn and tracked declares the dock's geometry stale. The move is announced even though the dock's measured box still rules it out. The mounted root should count as drawn when it already renders children.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: historical root visibility ignores mounted containers
- confidence: sure

## Outgoing strategy capture omits unmeasured hosts that already answer visibility

- where: src/focus/strategy-visibility.ts:688 (captureOutgoingLayouts)
- scenario: Attach a ContainerHost with an includeChild filter to a strip parent before its first viewport measurement. While it is the only host, childrenShowing uses its filter and headless strategy answers. Switch strategies and reorder the focused child in one transaction. The old-arrangement comparison loses that host because captureOutgoingLayouts skips it, then reconstructs the old strip from fallback strategy inputs and counts peers the old host filtered out. That can announce a position change even when the focused pane keeps its position among the same admitted peers.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: outgoing capture and live visibility use different host selection
- confidence: sure

## Retiring a hosted strategy loses its initial layout state

- where: src/focus/strategy-visibility.ts:700 (captureOutgoingLayouts)
- scenario: A measured ContainerHost draws a tab strategy whose initialState selects the first child and whose layout reads that selection from state. The container has never written strategy state, so the host seeds it for each layout. Switch strategies while reordering the focused tab. The outgoing capture supplies a note with both state and storedState undefined, so the old-layout comparison treats undefined as the actual drawn state and skips initialState. It can miss the formerly visible tab and announce a move even when that tab remained the sole reachable peer.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: a hosted snapshot marks raw store state as renderer-supplied state
- confidence: sure

## A cached departure projection survives scrolling that changes its answer

- where: src/focus/strategy-visibility.ts:586 (recordedInputs)
- scenario: In a scrollable floating strip, anchor a floating pane to a sticky tiled pane and preview moving the tiled pane out. The floating strategy releases the anchor using the sticky pane's displayed position, which depends on layoutViewport. Scroll the source and request the same drop again with the same layout size and pointer. The departure projection reads the visible viewport directly from the host without recording it in the trial dependencies. The actual departure participant also reads it without recording it. The cached preview can release the anchor at its old coordinates while a fresh departure uses the scrolled position.
- evidence: read
- severity: medium
- fix: src/showing.ts, src/container-host/strategy-calls.ts
- size: function
- cause: trial input tracking omits the scroll-adjusted viewport
- confidence: likely

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
