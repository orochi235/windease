## A collapse policy cannot read the prospective wrapper during strict split validation

- where: src/collapse.ts:223 (resolveCollapseFor)
- scenario: Split a visible empty container into a new strip with a 100 px floor for the new sibling, in 100 px of available space. Use a collapse policy that checks whether `getNode(parentId)?.container?.childOrder` includes the pane and returns zero extent when it does. Strict validation sees no wrapper record and charges the original pane's floor, so it can refuse a split that would fit once the wrapper exists.
- evidence: read
- severity: medium
- fix: src/split.ts, src/collapse.ts
- size: function
- cause: prospective membership and parent options without a projected parent record
- confidence: sure

## Drop configuration accepts fit requirements on a path that ignores them

- where: src/container-config.ts:43 (DropConfig)
- scenario: Configure a grid with `drop: { fit: 'refuse', cell: false }`. This typechecks and describes a drop that requires a valid cell, but both React bindings skip the cell resolver and the fit requirement, so an ordinary insertion can succeed. The type should require cell selection when fit is set, or fit should enable cell selection.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: cell-dependent option declared independently
- confidence: sure

## Promoting the drop destination discards its projected arrival

- where: src/collapse.ts:177 (projectCollapseNodes)
- scenario: An auto-unsplit group contains two empty containers, A and B. Move A into B. The group dissolves and B is lifted to the outer parent with A inside. During drop admission, a collapse policy for A that checks whether B's child order contains A sees B's old empty order. The lifted record takes precedence over the arrival record, so a strategy that admits based on A's collapsed extent can give the wrong answer.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: promotion replaces the arrival record instead of composing with it
- confidence: sure

## A floating group’s promotion preview loses the size its survivor will inherit

- where: src/drop-departure.ts:73 (projectPromotion)
- scenario: Tear a tab out to a floating desktop at 240 × 100, then split the floated pane with a second pane. Drag one child out of that auto-unsplit group. The projection supplies the survivor's original preferred size to preview and admission. The committed unsplit uses the group's float size record and transfers the floating slot's preferred size to the survivor, so a survivor with a different original size can change dimensions at drop.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/split.ts
- size: function
- cause: promotion projects placement without the float size transfer
- confidence: sure

## Collapse policies see the wrong sibling order after a projected departure from a pinned row

- where: src/collapse.ts:186 (projectCollapseNodes)
- scenario: A strip has children `[source, editor, toolRail, notes]`, with the empty tool rail pinned at index 2. A collapse policy gives an end-position rail 32 px and an interior rail 0 px. Project moving source out by passing it in the departure set. The policy sees `[editor, toolRail, notes]` and returns 0 px. The store preserves the rail's pin when the move commits, leaving `[editor, notes, toolRail]` and producing 32 px.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: projecting a removal by filtering without preserving pin slots
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 5 findings, files read: 6 -->
