## Nested max-content observers can keep each other measuring indefinitely
- where: src/container-host/dom.ts:193 (observeNatural)
- scenario: An outer content-width pane contains another content-width pane, with both measurement boxes observed using width: 'max-content'. An inner measurement changes its inline style, which the outer observer sees as a subtree mutation. The outer measurement then changes its own inline style, which the inner observer watches as an ancestor. Each clears only its own observer's records, so the callbacks keep queuing one another even when the width has settled.
- evidence: read
- severity: high
- size: design
- cause: temporary measurement styles observed by other measurement bindings
- confidence: sure

## An observed pointer can remain active after the browser window loses focus
- where: src/container-host/dom.ts:281 (observePointer)
- scenario: Hover a pointer-sensitive surface with a mouse, then switch applications with the keyboard while leaving the pointer in place. This can blur the window without a pointerleave or pointercancel on the element. The saved pointer continues feeding the strategy and the frame loop stays armed. Clear the pointer and stop tracking when the window loses focus.
- evidence: read
- severity: medium
- size: function
- cause: pointer cleanup only on element boundary and cancellation events
- confidence: likely

## A destination strategy's ordinary false flag hides a rendered split preview
- where: src/container-host/compute.ts:61 (compute)
- scenario: Split onto a child in a container using the lane strategy pattern in CustomStrategy.stories.tsx, whose layout returns isPreview: false when it receives no preview input. The outer strategy sees the new wrapper in the trial and has no direct source, so it receives no preview input. The host flattens that wrapper and draws both split panes, but reports isPreview: false, so React omits the split shade over the source.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts, src/container-host/compute.ts
- size: function
- cause: ordinary outer layout flag treated as a verdict on the flattened preview
- confidence: sure

## A new split wrapper loses the drag input when laying out its panes
- where: src/container-host/outcome-preview.ts:195 (previewLayout)
- scenario: During a split preview, put an empty container in one of the new strip's two slots and use a collapse policy that gives it one extent during a drag and another otherwise. The outer host supplies the current drag, but the wrapper layout asks the policy with no drag and renders the wrong split sizes. Passing the drag through also requires collapseKey to track answers for those nested panes so setDrag refreshes an already-read preview.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts, src/container-host/inputs.ts
- size: function
- cause: wrapper layout and collapse invalidation omit nested drag-dependent inputs
- confidence: sure

## A split preview loses the sticky position of the slot it replaces
- where: src/container-host/outcome-preview.ts:257 (previewLayout)
- scenario: In a horizontally scrolled strip with overflowMode: 'scroll', split onto a sticky pane. The split wrapper inherits the target's sticky placement and the outer strip marks the wrapper sticky. The preview flattens the wrapper to source and target rectangles and drops its sticky entry, so both preview panes scroll with the row even though the committed wrapper holds its slot onscreen.
- evidence: read
- severity: medium
- size: function
- cause: wrapper sticky inset discarded when its geometry is flattened
- confidence: sure

## Resizing a hand-preview destination can leave its arrival placement stale
- where: src/container-host/compute.ts:93 (runHostPreview)
- scenario: A custom strategy uses its documented land hook to center an arriving pane by writing placement.x from the hook's container width. Preview the same insertion at widths 400 and 600 using setViewport. The layout reruns at 600, but its hand trial is reused because the drop plan and store version are unchanged. The preview still has the position written for 400, while committing the move uses 600.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/container-host/inputs.ts, src/dnd/hand-preview.ts
- size: function
- cause: cached trial omits host inputs read by arrival hooks
- confidence: sure

## Continuously changing a hand-set split configuration grows the trial cache
- where: src/container-host/compute.ts:93 (runHostPreview)
- scenario: A split designer uses a slider or pointer distance to vary split.config.gap or share while keeping the same hand-set preview active. Each distinct configuration adds a full trial for the same store version to the host's DropTrials map. No bound evicts older trial trees while that preview remains active. Keep a bounded set of recent plans while retaining reuse for cursor-only changes.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: dangling historical plans in a version-scoped map
- confidence: sure

## A split preview loses the angle of its wrapper's slot
- where: src/container-host/outcome-preview.ts:204 (previewLayout)
- scenario: Use a bowed strip with a host that applies the angle channel as shown in the README, then split onto an off-center pane. The outer strategy attaches an angle to the prospective wrapper. Flattening adds only x and y offsets and drops the wrapper's channels, so the preview shows axis-aligned panes in different screen positions from the two panes inside the rotated wrapper after commit.
- evidence: read
- severity: medium
- size: design
- cause: wrapper flattening omits the rendered transform
- confidence: sure

## Natural sizing misses decoration changes when content and chrome are the same element
- where: src/container-host/dom.ts:173 (observeNatural)
- scenario: A DOM host passes its bordered content box as both el and chrome with default box measurement. Increase the element's padding by changing its class while its content-box width and height stay fixed. The initial report includes padding, but the content-box observer has no size change to deliver and the same-element shortcut installed no chrome observers. The pane keeps its old natural extent.
- evidence: read
- severity: low
- size: line
- cause: chrome observation skipped when both roles share one element
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 9 findings, files read: 6 -->
