## A preset can focus a grid pane that has no placement
- where: src/nuts/preset.ts:300 (presetToStore)
- scenario: Give a one-cell grid `cols: 1, rows: 1` and two ordinary panes, then set `data.initialFocus` to the second pane. The grid leaves the second pane unplaced, but preset validation checks only lifecycle visibility and withholding by literal strip and stack ancestors. The loader gives the second pane store focus even though it cannot render. An initial focus request for a withheld pane should be rejected before registration, as it is for a strip at capacity.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: design
- cause: initial focus validation omits grid placement
- confidence: sure

## A destroyed pane still passes the preset loader's live-record check
- where: src/nuts/preset.ts:320 (presetToStore)
- scenario: A supplied store's `node.registered` listener sends `destroy` to a newly registered leaf's lifecycle machine. Raw lifecycle transitions from store observers are supported and exercised by src/store.structural-observers.test.ts. The transition commits and keeps the record with its original lifecycle machine. The preset loader then calls `showNode` on that destroyed leaf and throws `illegal-transition`. This is distinct from the ruled-out ID collision because the listener neither registers nor unregisters a node and throws no error of its own. The preset loader should skip the destroyed record just as it skips an unregistered one.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: lifecycle identity checked without lifecycle state
- confidence: sure

## The preset type accepts a root placement that all loaders reject
- where: src/nuts/preset.ts:128 (Preset.mechanics)
- scenario: Promote a saved nested pane to the root of a one-pane preset by using its existing `PresetNode` as `mechanics`. The pane's ordinary `placement: { size: { w: 240 } }` passes type checking, but `presetTree` rejects it because the root has no parent. The root's declared type should forbid placement, as the constructor's parentless variant already does, so a caller can catch the mistake before loading.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: root and child share a placement-bearing type
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/turned-frame.ts

<!-- done: 3 findings, files read: 2 -->
