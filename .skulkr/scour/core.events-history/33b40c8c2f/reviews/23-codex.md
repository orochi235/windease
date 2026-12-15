## A descendant can swallow the pointer release that watchRelease is meant to catch
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host follows the README's custom-seam example and calls watchRelease without options. The pointer loses capture, then is released over an editor or other widget that stops pointerup propagation. The window's bubble listener never runs, leaving the gesture and its listeners active. The built-in bindings pass capture: true and see the same release before the widget can stop it.
- evidence: read
- severity: medium
- size: line
- cause: release fallback defaults to bubbling
- confidence: sure

## History accepts async restore callbacks that can change the store after undo fails
- where: src/history.ts:60 (HistoryController.undo and redo)
- scenario: A host changes its restore function to async so it can load assets before calling deserialize. The callback still typechecks as returning void. Undo calls it, detects the promise, and restores the old history cursor. After the await, deserialize changes the store to the earlier snapshot anyway. The API requires a synchronous restore and should reject this callback at the type boundary.
- evidence: read
- severity: medium
- fix: src/history.test.ts
- size: design
- cause: void callback accepts promise return values
- confidence: sure

## A pin can move a tentative insertion to the wrong side of a sibling when the source group prunes
- where: src/layout-node-adapter.ts:327 (runStrategyForContainer)
- scenario: A strip has order G, P, B, with P pinned at index 1 and G an auto-pruning group whose sole child is S. Drag S to the seam before G. The preview removes G and preserves P's pin first, making B, P, then inserts S before the next surviving anchor P, making B, S, P. A real move inserts S at index 0 while G still exists, preserves P's pin, and then prunes G, leaving S, P, B.
- evidence: read
- severity: medium
- size: function
- cause: preview clamps pins before inserting the arrival
- confidence: sure

## A hidden pinned pane's reveal handle can jump on drop
- where: src/layout-node-adapter.ts:350 (runStrategyForContainer)
- scenario: A neighbor-resize strip with overshoot: 'hide' has order A, H, B, with H hidden and pinned at index 1. Drag B before A. The preview shifts H's gap from 1 to 2, placing its reveal handle after both visible panes. The store preserves H's pin on release, producing B, H, A and putting the reveal handle between the visible panes.
- evidence: read
- severity: medium
- size: function
- cause: visible insertion shifts hidden gaps without applying pins
- confidence: sure

## An auto-unsplit survivor can preview on a page it will leave on drop
- where: src/layout-node-adapter.ts:198 (projectDropChildren)
- scenario: A paged parent shows page 0 and contains a two-child auto-unsplitting group with no assigned page. The child that will survive has placement.page set to 1 from a previous parent. Drag the other child out of the group into the paged parent. The preview substitutes the survivor but keeps its page 1 and withholds it. The committed unsplit clears the survivor's old page and takes the group's placement, which puts it on page 0.
- evidence: read
- severity: medium
- size: line
- cause: projected promotion retains the survivor's old page
- confidence: sure

## A plain reorder preview can retain the old grid cell in a custom strategy
- where: src/layout-node-adapter.ts:331 (runStrategyForContainer)
- scenario: A custom strategy honors placement.cell the way grid does and otherwise flows panes in items order. In a same-parent insert preview, the adapter moves the item in the list but supplies its old cell, so the strategy keeps drawing it there. The insert commit clears the cell and the pane flows at its new position. Built-in grid compensates by clearing the cell itself.
- evidence: read
- severity: medium
- size: function
- cause: only incoming projections clear placement.cell
- confidence: sure

## A reorder that changes only layout channels is treated as an unhandled preview
- where: src/layout-node-adapter.ts:381 (runStrategyForContainer)
- scenario: An overlapping card layout gives every card the same rectangle and emphasizes the first card with an opacity channel. Move the first card to the second slot. The tentative result updates both cards' opacity, but the adapter compares only rectangles, leaves isPreview unset, and the React host keeps drawing the source's real chrome alongside the drag ghost.
- evidence: read
- severity: low
- size: function
- cause: preview inference ignores channel changes
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/layout-node-adapter.ts

<!-- done: 7 findings, files read: 12 -->
