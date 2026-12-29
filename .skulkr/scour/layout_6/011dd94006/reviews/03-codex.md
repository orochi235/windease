## Splitting a collapsed pane on an inactive page can activate its dormant zoom
- where: src/layout/zoom.ts:23 (renamedZoom)
- scenario: Use an assigned `pageStrategy(stripStrategy)` with page 0 selected. On page 1, put a visible empty group `a` collapsed to 24 px by the collapse policy and a sibling `b`, with `inner.zoom` set to `a`. While still on page 0, wrap `a` with a perpendicular `store.split`. The pager forwards only page 0's items to `renameChild`, so `renamedZoom` treats the absent `a` as uncollapsed and transfers zoom to the new wrapper. When page 1 is selected, the nonempty wrapper fills the page and withholds `b`. The collapsed slot's dormant zoom should be left alone, as it is when the same split runs with page 1 selected.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts, src/layout/page/strategy.ts
- size: function
- cause: page filtering drops the outgoing child's collapse status
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 1 findings, files read: 3 -->
