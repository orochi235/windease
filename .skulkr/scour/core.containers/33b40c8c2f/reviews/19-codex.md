## A collapse policy sees the old parent on a pane being evaluated for a new parent
- where: src/collapse.ts:127 (resolveCollapseFor)
- scenario: Move a visible empty strip from a sidebar into a main strip. A collapse policy reads `getNode(id)?.membership?.parentId` to collapse sidebar panes to zero and leave main-strip panes open. During drop admission or a strict split the policy gets the prospective `parentId`, but following the queried pane's membership through the documented reader still leads to the sidebar. It returns zero for the prospective layout, then keeps the pane open after the move. A strict split can therefore admit a pane whose restored minimum no longer fits.
- evidence: read
- severity: medium
- fix: src/split.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: prospective parent only applied to the policy argument
- confidence: sure

## Drop config accepts a required-cell rule with cell drops disabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: A typed `DropConfig` of `{ fit: 'refuse' }` on a grid silently falls back to ordinary insertion even over an occupied cell. Both React registration paths only pass the required-cell rule when `cell` is enabled. The type also accepts `{ cell: false, fit: 'refuse' }` although the settings cannot take effect together.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: fit is independent of cell mode
- confidence: sure

## Reading the parent's config from each collapse policy makes drop admission quadratic
- where: src/collapse.ts:144 (resolveCollapseFor)
- scenario: Drag a panel from another root over a strip containing many visible empty containers. Each container's collapse policy reads `getNode(parentId)?.container?.config` to select its collapsed size. Admission builds the projected items on every pointermove for a strategy with `canAccept`. The departure set is nonempty because it includes the dragged panel. Every policy call scans the entire destination child order to look for departures, even though the dragged panel was never a destination child. With N empty containers the N parent reads do N full scans.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: repeated linear scans of the same projected parent
- confidence: sure

## An incumbent's collapse policy cannot see the arriving sibling during admission
- where: src/collapse.ts:150 (resolveCollapseFor)
- scenario: A strip initially contains one empty drawer. Its collapse policy reads `getNode(parentId)?.container?.childOrder.length` and closes the drawer only while it has no siblings. A panel is dragged in from another strip. Admission builds a prospective item list containing both panes, but the policy reader only removes children from the live order and still sees one child. A capacity check can therefore admit the panel with the drawer at zero extent. When the panel lands, the drawer opens and the same two panes exceed the capacity.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: the projected parent order omits the arrival
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
