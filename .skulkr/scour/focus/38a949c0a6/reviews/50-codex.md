## Headless focus projection loses measured child sizes
- where: src/focus/strategy-visibility.ts:103 (noteHeadlessStrategy)
- scenario: A headless caller renders a shelf of content-sized panes with runStrategyForContainer and supplies naturalSizes through its natural argument. When the focused pane is hidden, succession reruns the shelf with the recorded viewport and strategy but without the measurements. A remaining pane with no preferred size becomes unplaced in that projection, leaving focus empty even though the caller's layout still places it.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless registration drops layout inputs
- confidence: sure

## Headless focus projection ignores host-managed strategy state
- where: src/focus/strategy-visibility.ts:399 (shownChildren)
- scenario: A headless host renders pageStrategy with its own state selecting page 1, as runStrategyForContainer permits. With no state saved on the Store, hiding the focused pane projects the initial page 0 and may focus a pane there instead of the remaining pane on page 1.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: state read from a different owner than rendering
- confidence: sure

## Headless focus succession can select a child filtered out by the renderer
- where: src/focus/strategy-visibility.ts:343 (shownChildren)
- scenario: Render a headless strip containing Editor, Debug, and Search with runStrategyForContainer and an includeChild callback that excludes Debug. Hide focused Editor. The focus projection has no attached host filter and includes Debug, so succession selects Debug even though Search is the next rendered pane.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless registration omits the child filter
- confidence: sure

## A host drag opens a strip pane for layout but not for focus succession
- where: src/focus/strategy-visibility.ts:359 (shownChildren)
- scenario: Set collapse({ to: 0, dragTo: 120 }) and begin a host drag that accepts an empty focusable strip pane next to the focused editor. Hide the editor while that drag is active. The projection passes the host drag into collapse and allocates 120 pixels to the pane, but the strip still tags it collapsed. The exception for drag-opened panes only runs for an explicitly supplied navigationDrag, so succession skips the pane despite its usable rendered area. A core geometry source that relies on the attached host drag can also lose the pane during navigation.
- evidence: read
- severity: medium
- size: line
- cause: drag exception checks its source instead of the effective drag
- confidence: sure

## Directional resolution skips the strategy registered by a headless layout
- where: src/focus/resolve.ts:130 (builtinResolve)
- scenario: A headless renderer uses runStrategyForContainer to lay out two panes with a custom navigate hook that returns null for Right. Calling resolveNavigation with the same store and measured rectangles but no optional strategy map selects the pane on the right by geometry. The renderer has already registered the strategy for focus projections, and the same hook would refuse the move with an attached host.
- evidence: read
- severity: medium
- size: line
- cause: directional lookup omits the headless registry
- confidence: sure

## A newly shown peer with stale geometry is omitted from a move announcement
- where: src/focus/announcer.ts:182 (bindAnnouncer)
- scenario: In a measured strip, hide Notes but leave its old zero-width rectangle in the geometry source until the next render. In one transaction show Notes and move the focused Editor after it. The current layout projection places both, but the special case for a newly shown peer only covers a missing rectangle, so the announcer omits Notes and reports Editor's position in a row that is one pane too short.
- evidence: read
- severity: low
- size: function
- cause: newly visible panes only bypass absent geometry
- confidence: sure

## A rejected departure hook erases the visibility check for focus succession
- where: src/focus/strategy-visibility.ts:409 (shownChildren)
- scenario: An attached custom single-pane layout displays its selected child or the first remaining child, and its depart hook throws for the editor being closed. With child order [Editor, Notes, Search] and state selecting Search, unregister focused Editor. The real departure leaves the strategy state intact and Search stays displayed. The focus projection abandons the entire layout when depart throws, so succession can select the first remaining sibling Notes, which is withheld.
- evidence: read
- severity: medium
- size: function
- cause: projection discards visibility when a state hook fails
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 9 -->
