## A drag can leave ancestor layouts cached with their old descendant size limits
- where: src/container-host/inputs.ts:136 (collapseKey)
- scenario: A horizontal outer strip lays out a horizontal nested strip containing an open pane with a 60 px minimum and an empty tray. A collapse policy holds the tray at 24 px until a drag approaches, when it opens and its normal 120 px minimum applies. The nested strip's floor grows from 84 px to 180 px with zero gap and padding. Calling setDrag on the outer host leaves its cached placements intact because its immediate child, the nested strip, has the same ID, collapse state and lock.
- evidence: read
- severity: medium
- size: function
- cause: collapse signature drops derived size limits
- confidence: sure

## A max-content measurement stays stale when a container query changes only intrinsic width
- where: src/container-host/dom.ts:213 (observeNatural)
- scenario: A width-measured text pane is constrained by its strip and has a fixed line height. Resizing a CSS query container above it crosses a breakpoint that changes the text's letter spacing while the text still wraps to the same number of lines and the measurement box retains its width. No observed element resizes and no class, style attribute or content changes, so the cached unwrapped width stays at the old breakpoint's value.
- evidence: read
- severity: low
- size: function
- cause: no resize observation of query ancestors
- confidence: likely

## The one-tab wrapper in a split preview loses its dragged pane's measured size
- where: src/container-host/outcome-preview.ts:235 (previewLayout)
- scenario: Configure the documented drop.wrap one-tab stack and drag a pane with hints.sizing.w set to 'content' and a 220 px measured width onto a horizontal split. The new stack inherits the pane's content-sizing hint. The preview seeds measurements only for direct children of the host and skips the source when looking for a measurement to borrow. The new stack is one level deeper, has no published element, and reaches the new strip without LayoutItem.natural. The preview allocates its extent from fallback sizing even though the dragged pane's measured width is available from the source host.
- evidence: read
- severity: medium
- size: function
- cause: borrowing measurements only for the incumbent's outer wrapper
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 3 findings, files read: 7 -->
