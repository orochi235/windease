## Move announcements count siblings that the host says are unreachable
- where: src/focus/announcer.ts:97 (bindAnnouncer)
- scenario: Move the focused editor after an existing collapsed pane into a destination where both children remain lifecycle-visible. A geometry source supplied to the binding reports the other pane collapsed. The deferred move callback counts it and says “position 2 of 2”, even though the editor is the only reachable pane. The reorder callback uses the supplied geometry to exclude such siblings.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: move path bypasses reachability filtering
- confidence: sure

## Bulk grid reorders reconstruct the previous visibility with the new cell placement
- where: src/focus/announcer.ts:124 (bindAnnouncer)
- scenario: Use a grid configured with cols: 2 and maxRows: 1, ordered [Editor, Preview, Logs]. Preview has an explicit cell on row 1 and is withheld, so the geometry reports only Editor and Logs. With Editor focused, moveNodes([Preview], grid, 0) clears Preview's cell and admits it ahead of Editor. The announcer reconstructs the old order with Preview's new placement, making both projected sets contain Editor and Preview. It then filters Preview out of both orders using the old geometry and stays silent when Editor moves from first to second.
- evidence: read
- severity: low
- fix: src/store/events.ts, src/store/move/move-nodes.ts
- size: design
- cause: bulk reorder events omit previous placement snapshots
- confidence: sure

## A nested focus departure can pick a pane in a subtree that is already closing
- where: src/focus/successor.ts:38 (isShownSuccessor)
- scenario: Close group G containing focused Editor and another visible, focusable tab Preview, with a focusable pane outside G. A successor policy hides Editor when called with reason destroyed and defers when called with reason hidden. During the nested hide, G still appears visible, so Preview wins as Editor's sibling. The store refuses to focus Preview because G is already departing, and the outer close sees that Editor has already blurred and stops. Focus is lost even though the outside pane was available.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: design
- cause: successor eligibility projects only the innermost departure
- confidence: sure

## Reorders that admit a pane also count already-unreachable siblings
- where: src/focus/announcer.ts:137 (bindAnnouncer)
- scenario: A strip capped at three children shows [Rail, Editor, Logs] and withholds Preview. The host reports Rail as collapsed in the supplied geometry. Focus Editor and reorder Preview ahead of it so the strip now shows [Rail, Preview, Editor]. The change in the projected set disables geometry filtering for every sibling. The announcement says “position 3 of 3” when Editor is second of two reachable panes. Preview needs the projected visibility because its rect is stale, while Rail was already in the projection and still has usable collapse metadata.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: geometry fallback is applied to the entire sibling order
- confidence: sure

## Directional strategy callbacks lose the natural sizes their layout uses
- where: src/focus/resolve.ts:110 (builtinResolve)
- scenario: A custom wrapping strategy uses measured LayoutItem.natural widths for children with hints.sizing to decide which row each child occupies. It implements navigate with the same row calculation to intercept arrow keys. The host runs layout with the real measurements, but resolveNavigation passes undefined for the natural-size map when putting together that strategy's navigation items. The override sees fallback widths and can select a reachable pane in the wrong row, which passes the resolver's result check.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: navigation projects layout items without the host's measurements
- confidence: sure

## Ordinal navigation can select a pane that already moved out of the sibling group
- where: src/focus/resolve.ts:147 (builtinResolve)
- scenario: With notifyMs throttling, publish a row [Editor, Preview, Logs] and another visible root. Move Preview into the other root, then resolve next from Editor before the queued publication. The old row and old Preview rect are still published. Preview also passes canNavigateTo because its new ancestors are open, so next selects Preview instead of Logs. F6's leaf walk already rejects the old published edge because Preview's live parent differs.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: sibling candidates are validated without checking their live membership
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 6 findings, files read: 7 -->
