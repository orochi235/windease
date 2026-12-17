## Hand-set previews retain every distinct drop plan until cleared
- where: src/container-host/compute.ts:93 (runHostPreview)
- scenario: A live tabletop uses setPreview to follow a pane across an open-ended grid without clearing the preview between cells. Each new cell retains another DropTrials entry and its trial reader at the same store version. The host needs bounded reuse across successive requests.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: unbounded hand-preview trial cache
- confidence: sure

## A split preview lays out panes inside its new wrapper without the current drag
- where: src/container-host/outcome-preview.ts:195 (previewLayout)
- scenario: Drag a pane onto an empty tool group using a collapse policy whose extent changes when that drag can land inside the tool group. The new split's inner layout asks the policy with no drag, so the preview draws the tool group at its default collapsed extent even though the host was given the active drag and uses it for other panes.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: drag context dropped at the wrapper boundary
- confidence: sure

## Nested content-width observers can trigger each other indefinitely
- where: src/container-host/dom.ts:200 (observeNatural)
- scenario: Give a recursive panel and a pane it contains hints.sizing.w = 'content', so both React measurement boxes use max-content observation. Measuring the outer box edits its style and queues the inner box's ancestor observer. Measuring the inner box edits its style and queues the outer box's subtree observer. Each measurement drains only its own observer, so once both have content measurements, one reading can start a mutation microtask loop even when the measured widths are stable.
- evidence: read
- severity: high
- fix: src/container-host/dom.ts
- size: design
- cause: temporary measurement mutations escape to other measurement observers
- confidence: sure

## Split previews lose the sticky inset of the wrapper's slot
- where: src/container-host/outcome-preview.ts:255 (previewLayout)
- scenario: Split onto a sticky pane in a scrolled grid. When the prospective wrapper occupies the sticky slot, its panes get flattened into the preview placements, but the sticky map discards the wrapper id and never gives the drawn panes the slot's scroll correction. The preview scrolls away from the pinned position the split will occupy.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: wrapper flattening remaps geometry without remapping sticky offsets
- confidence: sure

## Natural size stays stale when the measured element is also its own chrome
- where: src/container-host/dom.ts:173 (observeNatural)
- scenario: A DOM binding passes the same auto-sized inner element as content and chrome to include its padding. With fixed content dimensions, adding 8px of padding increases the border box while leaving the content box unchanged. The initial report includes padding, but the binding skips the border-box and attribute observers for this element, so the reported size retains the old padding.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: chrome observation skipped for a shared element
- confidence: sure

## A filtered host drops split previews onto children it normally draws
- where: src/container-host/outcome-preview.ts:218 (previewLayout)
- scenario: A consumer constructs a ContainerHost with an includeChild filter that selects panes by an ID allowlist. A split targeting an allowed pane replaces that pane with a generated wrapper in the trial tree. Applying the allowlist to the generated ID removes the slot before the flattening code can draw either pane, so the allowed target disappears during preview.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: filter applied to generated wrapper identity
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 6 findings, files read: 6 -->
