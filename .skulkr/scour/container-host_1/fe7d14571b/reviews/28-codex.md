## Pointer-driven layouts freeze over chrome that stops bubbling moves
- where: src/container-host/dom.ts:426 (observePointer)
- scenario: Put editor chrome that stops propagation of `pointermove` inside a pointer-driven container. This is the editor behavior exercised by `src/react/dnd/pointerDrag.test.ts`. Enter the pane and move within the editor. The layout keeps the enter point because its ancestor listener never receives the move, and its animation-frame reread only reprojects the last screen point. The layout should receive the current pointer position.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: line
- cause: bubble-phase motion listener
- confidence: sure

## Content-width measurement stays stale after an ancestor changes a styling attribute
- where: src/container-host/ancestry.ts:51 (createAncestryWatch)
- scenario: Measure a content-width pane with single-line text clipped to its assigned width. Toggle `data-density` on an ancestor, using an existing selector to change that text's letter spacing. The allocated width and line height stay the same, so ResizeObserver has no change to report. The ancestry observer ignores the attribute and the old intrinsic width persists even though the text now takes more space.
- evidence: read
- severity: medium
- fix: src/container-host/ancestry.ts
- size: line
- cause: ancestor attribute filter omits CSS selector inputs
- confidence: sure

## Content-width measurement misses text updates inside a pane's shadow chrome
- where: src/container-host/dom.ts:240 (observeNatural)
- scenario: A content-width pane contains a web component whose open shadow root renders a single line of text. Update the text in the shadow root while the measurement box remains at its allocated width and the line stays the same height. The unwrapped width changes, but the subtree MutationObserver does not cross the shadow boundary, and the box does not resize to trigger a fresh measurement. The strategy keeps using the previous intrinsic width.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: design
- cause: observation stops at the light DOM subtree
- confidence: sure

## A content observer bound before insertion never starts watching the new ancestors
- where: src/container-host/dom.ts:158 (observeNatural)
- scenario: Bind `observeNatural(id, el, undefined, { width: 'max-content' })` to a detached measurement element, then append it to a live container. Its ResizeObserver reports the initial laid-out size, but that callback never refreshes the ancestry watch. Toggling a class on the new parent to change the width of single-line text in a fixed-width box therefore leaves the measured width stale. Binding after insertion observes the class change correctly.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: first resize after insertion measures without refreshing ancestry
- confidence: sure

## A horizontal split preview shrinks the outer stack's tab band
- where: src/container-host/outcome-preview.ts:421 (projectSlotChannel)
- scenario: Preview a left or right split onto the active tab of a stack with a top header and a 200 px body. The trial preserves the 200 px header above the new split wrapper, but flattening the wrapper assigns each pane a narrower `bandW` and shifts `bandX` for the right pane. The header is outside the body and remains full-width after commit. A chrome renderer reading the preview channels receives different tab geometry from the committed stack.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: per-axis slot-span test treats an external band as body geometry
- confidence: sure

## A prospective split receives pointer input even when the pointer is outside its box
- where: src/container-host/outcome-preview.ts:307 (previewLayout)
- scenario: A host uses box pointer tracking, and its registered strip strategy is wrapped in Warp with swell. Use the public `setPreview` to show a split in one slot while the pointer is over a neighboring slot of the same host. The prospective split receives a translated pointer outside its own box and swell displaces its panes. When mounted after the drop, that nested box receives no pointer at the same screen position, so its panes are laid out without the displacement.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: pointer translation skips the nested host's hit condition
- confidence: likely

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 6 findings, files read: 7 -->
