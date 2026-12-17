## Nested content-width measurements can trap the browser in mutation delivery
- where: src/container-host/dom.ts:200 (observeNatural)
- scenario: Render a content-width pane with its own container and a content-width child inside it. The outer measurement observer watches the child through its subtree, and the inner measurement observer watches the outer measurement box as an ancestor. Once both sizes have been reported, change either box's content. Measuring temporarily edits and restores the inline style, which queues records for the other observer. The other observer repeats the edit in response, and the two can keep delivering mutation callbacks without yielding to paint even when both measured widths have settled.
- evidence: read
- severity: high
- fix: —
- size: function
- cause: temporary measurement writes are drained only from the observer performing the measurement
- confidence: sure

## A split preview detaches a sticky grid cell from the viewport
- where: src/container-host/outcome-preview.ts:256 (previewLayout)
- scenario: Scroll a grid that has a top-sticky header cell and preview splitting that cell. The trial's wrapper inherits the cell's sticky placement, and grid reports a sticky inset under the wrapper's ID. The preview flattens the wrapper into two rects, then discards its sticky entry. The flattened panes use unscrolled coordinates and can jump out of view. After release the real wrapper sticks at the top again.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sticky insets are discarded for flattened wrappers
- confidence: sure

## New split wrappers ignore drag-dependent collapse while previewing
- where: src/container-host/outcome-preview.ts:195 (previewLayout)
- scenario: Split beside an empty utility container in an app whose collapse policy keeps empty containers narrow and opens them while a drag is active. The policy receives the live drag for the host's direct children, but receives undefined when the same pane is laid out inside the proposed split. The flattening step therefore previews the narrow width even while the policy requests an open pane. The host's collapse invalidation also checks only direct children, so changes to the inner pane's collapse answer cannot refresh a stationary preview by themselves.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: drag and collapse tracking stop at the host's direct children
- confidence: sure

## A hand-set drop preview reuses landing state calculated for an old viewport
- where: src/container-host/outcome-preview.ts:126 (runPreview)
- scenario: Attach a custom strategy with a documented land hook that chooses an arriving pane's slot or extent from the viewport. Set a hand preview, read it, and resize the host while keeping the same drop request. The host reruns layout at the new viewport, but the cached trial still contains the state or placement that land wrote at the old viewport. A real move at the new viewport runs land again and yields different geometry.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/container-host/wire.ts
- size: design
- cause: trial identity omits the host inputs read by landing hooks
- confidence: sure

## An outer strategy can suppress the source of a successfully laid-out split preview
- where: src/container-host/compute.ts:61 (compute)
- scenario: Use a custom outer layout strategy that reports isPreview as Boolean(preview), and drag a pane from another container to split a child of that outer container. The outcome layout hands the outer strategy a new wrapper and no direct preview input. The flattened result contains the incoming pane's rect, but the outer strategy's false flag wins over that placement. React omits the incoming pane from the preview, leaving the existing pane shrunken beside an empty slot.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: a verdict from a strategy that received no preview overrides the flattened source placement
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 5 findings, files read: 6 -->
