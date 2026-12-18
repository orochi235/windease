## Selecting a page-zero tab can leave a headless pager on page one
- where: src/focus/arrangement.ts:165 (pageStateFor)
- scenario: Render an assigned pager around a stack through runStrategyForContainer with caller state {page: 1} and undefined store state. Put another tab on page 0 and call store.setActiveChild for it. pageStateFor compares with the default page of the empty store slot, returns undefined, and setActiveChild only writes activeId. The next projection still uses page 1 from the headless note because the store slot is unchanged. Selecting the tab should switch to page 0.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: tab selection compares against persisted state while rendering uses caller state
- confidence: sure

## A failing reorder announcement suppresses other parents' announcements in the same transaction
- where: src/focus/announcer.ts:273 (bindAnnouncer)
- scenario: In one store.transact, reorder the focused editor among its tabs and reorder its containing group among the group's siblings. Each parent gets a batch. If the adapter throws on the first announcement, the event emitter catches the transaction.end listener's failure after the loop has already unwound, so the second announcement is never attempted. The deferred move path already isolates failures per announcement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: listener failure boundary encloses the whole reorder batch
- confidence: sure

## Navigation projects the last mounted view even when geometry comes from a different view
- where: src/focus/strategy-visibility.ts:60 (focusHost)
- scenario: Attach two ContainerHosts to the same parent with a grid configured to derive its columns from fixed cell width and cap its rows at one. The first viewport fits two cells and supplies geometry through its layout placements. The second viewport fits one cell and registers last. Resolving next from the first cell in the wide view rejects the measured second cell because isOpenPane treats the narrow host's projection as authoritative. The wide view should be able to navigate between the two panes it renders.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/focus/resolve.ts, src/focus/types.ts
- size: design
- cause: store-wide last-host selection has no link to the geometry source
- confidence: sure

## A reorder can hide an increase in the number of reachable panes
- where: src/focus/announcer.ts:257 (announceReorder)
- scenario: A headless strip has maxItems: 2 and order [Editor, Rail, Preview]. The geometry source reports Editor at normal size, Rail at zero width, and no rectangle for the withheld Preview. Move Preview to index 1. Editor goes from position 1 of 1 to position 1 of 2. The historical projection admits Rail because it has no viewport or size hint, then the old-only branch bypasses Rail's zero-width measurement. The announcer compares two counts of two and stays silent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: old-only projection membership overrides known unusable geometry
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 10 -->
