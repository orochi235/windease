## DropConfig accepts a strict cell-fit rule without enabling cell drops
- where: src/container-config.ts:41 (DropConfig)
- scenario: Configure a grid with `drop: { fit: 'refuse' }` to refuse drops without a valid cell. This typechecks, but both Container and PresetShell only forward requireCell when drop.cell is enabled, so a drop can go through as an ordinary index insertion. The type should require cell: true or 'displace' when fit is supplied.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: dependent options declared independently
- confidence: sure

## A zero collapse answer disables drops even when the parent lays the target out at full size
- where: src/collapse.ts:92 (resolveCollapseFor)
- scenario: Put an empty drop-enabled group under a stack that displays it, and apply collapse() to the group. The stack ignores LayoutItem.collapse and draws the group at full size, as README.md documents for strategies other than strip and grid. DragEngine.shut still interprets the zero policy answer as a closed drop target, so the visible group cannot take a pane. Hit testing should respect the applied layout.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: policy extent treated as actual layout extent
- confidence: sure

## Collapse drag acceptance can reject a grid drop that its cell policy would allow
- where: src/collapse.ts:145 (collapse)
- scenario: Put an empty grid under a strip that honors collapse, enable drop.cell, and use collapse({ dragTo: 160 }) with an acceptPolicy that requires the incoming pane's projected placement.cell. A valid cell drop would pass that policy. DragEngine.tryBegin supplies an accepts probe with only the target id, so prospectiveItems has no cell intent, the policy refuses, and the grid stays at zero where it cannot produce a cell hit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: ordinary insertion projection used for cell admission
- confidence: sure

The listed `src/container-host.ts` is absent at the frozen commit. Commit `90cc5eed` split it into modules under `src/container-host/`.

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts

<!-- done: 3 findings, files read: 5 -->
