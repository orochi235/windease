## Hand-set cell previews ignore a changed flow insertion anchor
- where: src/container-host/inputs.ts:107 (sameHandDrop)
- scenario: Set a hand preview for a grid drop with a cell and no flowBefore, then set one for the same source, cursor, column and row with flowBefore naming a flowed sibling. The second request compares equal and the cached preview still reserves a cell. DragEngine's planDrop instead uses flowBefore to insert into child order without reserving a cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing flowBefore comparison
- confidence: sure

## A flowed-page preview loses its accepted status when the arrival goes to another page
- where: src/container-host/outcome-preview.ts:352 (previewLayout)
- scenario: Preview a large card entering a flowed pager on page zero, where the trial puts it on page one. pageStrategy returns isPreview true and the new page assignments, including when the dragged card has no placement on the visible page. previewLayout only captures that verdict while visiting a placed source, so it deletes the flag and ContainerHost reports a non-preview while returning the trial's page geometry and channels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview verdict collected only from placements
- confidence: sure

## Collapse invalidation skips a promoted pane that its preview draws
- where: src/container-host/inputs.ts:157 (collapseKey)
- scenario: A root host includes its direct children but excludes the ID of an empty container nested inside an auto-unsplitting group. Preview moving the empty container's sibling out of the group. The preview draws the promoted empty container under the group's ID and applies includeChild to the group. The invalidation key applies the filter to the promoted ID and omits its collapse extent. Changing setDrag from refusing to accepting the empty container leaves the preview at its old width instead of opening it.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: preview layout and collapse invalidation use different child filters
- confidence: sure

## Natural width observation misses ancestor changes after a detached mount
- where: src/container-host/dom.ts:236 (observeNatural)
- scenario: Bind max-content measurement to a detached inner element, then mount it inside a fixed-width pane. ResizeObserver measures the mounted box, but the mutation observer still watches the original detached ancestry. Toggle a class on the mounted ancestor that changes inherited letter spacing while keeping the inner box's wrapped width and height unchanged. The reported natural width stays stale until another observed change, even though the new ancestor controls its intrinsic width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ancestry refreshed only by the existing mutation targets
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 4 findings, files read: 6 -->
