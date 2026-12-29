## Observing the page scroller misses page scroll events
- where: src/container-host/dom.ts:382 (observeScroll)
- scenario: A DOM host binds observeScroll(document.scrollingElement) and the user scrolls the page. The viewport scroll event targets the document, while this binding listens for scroll on the element and only listens for resize on the window. Without a separate pointer binding sampling scroll, layout().visible keeps its old offset until a resize or rebind.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: viewport scroll listener on the wrong target
- confidence: sure

## Natural measurement teardown leaves its sizing styles on the element
- where: src/container-host/dom.ts:194 (observeNatural)
- scenario: Bind an inner measurement element with a separate shell and size the element using the chrome custom properties that writeChrome supplies. After releasing the binding or destroying the host, the element still has the old shell's inline chrome width and height. Reusing it without that shell still subtracts the old padding and borders, and any inline values the caller had before the binding are lost.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: function
- cause: inline sizing properties lack a teardown
- confidence: sure

## Max-content width stays stale when slotted text changes
- where: src/container-host/dom.ts:324 (watchIntrinsicWidth)
- scenario: In a web component, measure a fixed-width box inside its open shadow root that contains a slot showing a single-line, clipped light-DOM label. Update the label's text node in place. The rendered box keeps its dimensions, the assignment stays the same, and the light-DOM text is outside every observed content subtree. The reported max-content width stays at the old text width.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: intrinsic width watcher follows physical descendants and misses assigned content
- confidence: sure

## A refused hand preview stays cached when its destination becomes visible
- where: src/container-host/compute.ts:89 (currentLayout)
- scenario: Keep a host attached to a fixed-size child container in an ancestor shelf with overflowMode 'unplaced'. Set a hand preview on the child while the ancestor's viewport is too small to place it and read layout(). The branch visibility check refuses before a DropTrial is recorded. Enlarge only the ancestor so it places the child. The child host keeps returning the cached refusal for the same preview request, although the destination now passes the visibility check.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/dnd/hand-preview.ts
- size: function
- cause: preview preflight dependencies omitted from cache validity
- confidence: sure

## A split preview can size the incumbent's slot from the incoming pane
- where: src/container-host/outcome-preview.ts:253 (previewLayout)
- scenario: In a horizontal strip, split an 80px content-sized pane onto a 240px content-sized pane with drop.wrap configured to put the incoming pane in a new stack. On the start edge, borrow visits the new source stack first, obtains its 80px measurement from the incoming pane and treats it as the incumbent's measurement because the stack itself has a different ID. The prospective split slot then uses 80px. On the end edge, it visits the actual incumbent first and uses 240px. Both edges should seed the outer slot from the incumbent.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: source wrapper mistaken for incumbent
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
