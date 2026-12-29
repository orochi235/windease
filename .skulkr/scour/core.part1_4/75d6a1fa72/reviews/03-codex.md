## The insert-preview contract omits the required item splice for direct strip calls
- where: src/layout-types.ts:372 (LayoutPreview)
- scenario: A headless caller lays out a 300 px strip with items a and b and passes insertId "ghost", insertIndex 1 and an insertItem for the incoming pane. The documented splice requirement only mentions reorders. The strip places a and b, returns no ghost and sets isPreview to false. The direct caller must also splice an incoming pane into items to get the documented between-pane preview, as the strip preview test does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: host-side splice documented only for reorders
- confidence: sure

## A custom cell hit-test can return conflicting drop instructions
- where: src/layout-types.ts:72 (LayoutCell)
- scenario: A custom strategy implements the README's cellAt extension and returns { col: 1, row: 0, flowBefore: "flowed", before: "celled", priority: 3 } when inserting beside a flowed pane in a compact row with reserved cells. Each field typechecks, but planDrop uses only flowBefore to commit an ordinary insertion and silently discards the reserved-cell position and priority. The built-in grid already returns the two alternatives separately. The hook should require custom strategies to choose one.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/plan.ts, src/layout/grid/strategy.ts
- size: design
- cause: one shape represents both cell reservation and ordinary insertion
- confidence: sure

## Affordance.childId incorrectly promises a single-child size write
- where: src/layout-types.ts:291 (Affordance)
- scenario: A headless host uses the field to identify which pane size to capture before dragging a strip seam with resizeMode "neighbor". The seam reports its leading pane as childId while the drag can write both panes' sizes. Desktop click controls also carry childId, including Close, which requests a close without writing a size. The field should describe the associated child, without promising a particular write set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: associated child documented as sole placement writer
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 3 findings, files read: 5 -->
