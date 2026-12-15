## Strict cell fit permits an index drop onto a nonfitting cell in the same grid
- where: src/container-config.ts:42 (DropConfig.fit)
- scenario: In a two-column grid with `drop: { cell: true, fit: 'refuse' }`, drag an existing two-column pane over the last column. The grid declines the cell because the span does not fit. The React target rejects that point for a pane from another parent, but for a pane already in the grid it falls back to a normal insert intent, which can reorder the pane and clear its explicit cell. The option promises to require a valid cell and sufficient room for either source.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: strict cell requirement applied only to cross-parent moves in vacant-cell mode
- confidence: sure

## Strict cell fit can be declared without enabling cell drops
- where: src/container-config.ts:43 (DropConfig.fit)
- scenario: A grid container accepts the typed configuration `drop: { fit: 'refuse' }` or `drop: { cell: false, fit: 'refuse' }`. Neither React entry point registers cell targeting for that configuration, so a drop can land by index without any cell-fit check. The configuration type should require `cell: true` or `cell: 'displace'` when a caller requests strict cell fit.
- evidence: read
- severity: low
- size: design
- cause: independent fields for cell targeting and strict cell fit
- confidence: sure

## Collapse policies see departed children during prospective layout
- where: src/collapse.ts:120 (resolveCollapseFor)
- scenario: A custom policy uses its supplied `getNode(id)` to collapse an empty tray to 24 px when it still holds hidden panes and to zero when it has no children. Drag the tray's sole visible child onto a sibling's edge to split it. The split preview supplies the departing child set, so the resolver invokes the policy as though the tray is empty, but `getNode(id).container.childOrder` still contains the departing child. The tray gets 24 px in the preview and zero after commit. The policy needs the projected children used to determine emptiness.
- evidence: read
- severity: medium
- size: function
- cause: policy reader bypasses the departure projection
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 3 findings, files read: 6 -->
