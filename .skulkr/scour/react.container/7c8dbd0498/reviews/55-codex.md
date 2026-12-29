## Unslotted preset panes still count as drawn by their host
- where: src/react/ParentContext.tsx:339 (useChildRegistry)
- scenario: Place a Zone's JSX Panel inside a web component with named slots and change its enclosing light-DOM element from a matched slot to an unmatched slot. The shell stops drawing, but composedContains still reaches the Zone through light-DOM ancestry, so drawsHere stays true. The preset keeps the pane in rendered layout and can give its invisible pane a focus or drop geometry entry. The registry already uses flatTreeContains for ordering and should exclude the same undrawn panes from the host's rendered layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drawn status uses composed ancestry instead of flat-tree membership
- confidence: sure

## Keyboard hide drops held panes from earlier resize reports
- where: src/react/AffordanceHandle.tsx:329 (AffordanceHandle.reportResize)
- scenario: In a Workspace with two sized roots sharing a flexible root, start with their saved widths larger than the available space. On the first arrow press, the seam saves the other sized root at its constrained width and reports it in held. The next arrow press can resize only the seam's own root because the other root's saved width now matches its drawn width. Continue to the hide clamp and press Enter. The hide restores the other root's original saved width, but the restoration report omits it because the cumulative report kept only the latest key's wrote set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: resize logs are merged but the held-pane inputs are replaced
- confidence: sure

## A failed hide on pointer release discards the report for committed resize steps
- where: src/react/AffordanceHandle.tsx:603 (AffordanceHandle.finish)
- scenario: Drag a strip seam with overshoot set to hide and a Panel onPlacementChange callback that accepts drag sizes but throws on the restoration requested by hide. Use an uncontrolled neighbor that the same drag also resizes. On release the hide transaction rolls back, so the pane stays visible and the neighbor keeps its committed drag width. The catch clears the resize report, so a seam.resized listener never hears about the width that stayed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release error clears the report regardless of the hide outcome
- confidence: sure

## Keyboard overshoot loses travel while a workspace resize awaits publication
- where: src/react/AffordanceHandle.tsx:539 (AffordanceHandle.advanceBury)
- scenario: In a Workspace backed by a Store with notifyMs set to 100, hold an arrow key on a hide-enabled seam as it approaches a floor. Suppose a repeat starts 12 px from that floor and the key step is 8 px. The first two repeats can reach the live clamp before the next publication, and further repeats can hit that clamp. Each repeat still measures 12 px of remaining travel from the published bounds and adds zero overshoot. Enter after the physical push can therefore find the seam unarmed. The pointer path already tracks the workspace position across samples that share unpublished bounds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: workspace travel tracking excludes keyboard steps
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
