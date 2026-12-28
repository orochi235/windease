## Visibility reuses a stale answer when a host filter changes its result
- where: src/showing.ts:417 (childrenShowing)
- scenario: A ContainerHost uses an includeChild callback that checks a host-owned set of admitted pane IDs. After a drop visibility check samples a pane as open, remove its ID from the set and repeat the check at the same pointer. The truth-side memo still matches the callback identity, store version, and geometry inputs. The registered target can still pass the visibility check when a fresh evaluation of the filter would refuse it.
- evidence: read
- severity: medium
- size: function
- cause: memo keys track filter identity but omit the filter's result
- confidence: sure

## Drop visibility runs the newest host's strategy against every host's inputs
- where: src/showing.ts:116 (askHost)
- scenario: Attach two ContainerHosts for one parent with the same strategy ID mapped to different strategies. The first draws a nested drop target and the newest leaves it out. A drop visibility check supplies the newest host's strategy through dropBranchVisible, and askHost uses it even for the first host. The merged answer can reject the target even though one mounted view draws it. An equivalent focus query can see it through the first host's own strategy.
- evidence: read
- severity: medium
- fix: src/showing.ts, src/dnd/DragEngine/branch.ts
- size: function
- cause: a single strategy override supersedes all per-host lookups
- confidence: sure

## Page-coordinate conversion reads the live browser window in core
- where: src/space.ts:122 (toPage)
- scenario: React's usePublishGeometry passes a real Window to toPage when publishing a measured pane. The core helper reads that window's live scrollX and scrollY properties. The adapter should sample the scroll and pass plain values to the core conversion.
- evidence: read
- severity: low
- fix: src/space.ts, src/react/focus/usePublishGeometry.ts
- size: function
- cause: the browser object crosses the measurement boundary
- confidence: sure

## An unmeasured second view can make an unplaced pane eligible for drops
- where: src/showing.ts:351 (hostAnswers)
- scenario: A measured strip with overflowMode 'unplaced' has two 80px panes in a 100px viewport, so it omits the second pane. Attach another host for that strip before setting its viewport. Its no-viewport query marks the second pane open, and the merged answer now accepts that pane's branch for drops although neither host draws it.
- evidence: read
- severity: medium
- size: function
- cause: inferred visibility from a host without a viewport outranks measured visibility
- confidence: sure

## A non-strict split loses the cross extent of a measured turned pane
- where: src/split-fit.ts:59 (replacementSizingHints)
- scenario: Give a pane content sizing on both axes, a 90-degree turn, a 120×60 natural measurement, and a fixed 60px width in a horizontal strip with crossAlign 'center' and a 400px viewport height. Its slot is 60×120. Split it vertically without strict checking. The replacement keeps the 60px placement width but gets no aspect because replacementSizingHints only reads measurements from strict.naturalSizes. The unturned wrapper fills the 400px cross axis instead of retaining the 120px slot.
- evidence: read
- severity: medium
- fix: src/split-fit.ts, src/store/replace-slot.ts
- size: function
- cause: replacement shape ignores available measurements on a non-strict call
- confidence: sure

## Grid split silently overrides the documented cols argument
- where: src/split-types.ts:74 (SplitInput)
- scenario: Call store.split with direction 'grid', into 4, cols 2, and a reused grid config containing cols 4. The type documents cols as passed through, but gridConfig spreads config last so the split uses 4 columns. The input can express two different column counts without a diagnostic or a documented precedence.
- evidence: read
- severity: low
- fix: src/split/config.ts
- size: design
- cause: two inputs set the same grid option with implicit precedence
- confidence: sure

## Drop visibility does quadratic work on a measured strip
- where: src/showing.ts:291 (askHost)
- scenario: Hover a nested target in a wide strip with hundreds of visible children and a collapse policy. Each hover visibility check bypasses the memo, and strip.shownChildren returns an array of all enterable IDs. askHost scans that array once per drawn pane, making a pointermove check quadratic even when every child is open.
- evidence: read
- severity: medium
- size: line
- cause: repeated array membership scans
- confidence: sure

## Preview config snapshots reset the start position of sticky regular expressions
- where: src/same-config.ts:40 (snapshotConfig)
- scenario: A custom strategy reads a sticky RegExp in its options to match from a caller-supplied offset, for example /pane/y with lastIndex 4 against 'new pane'. A hand-authored host preview snapshots the split config with new RegExp(value), which resets the offset to zero. sameConfig also treats expressions with different offsets as equivalent, so an offset-only preview update can be ignored.
- evidence: read
- severity: low
- size: function
- cause: RegExp handling preserves the pattern and flags but omits lastIndex
- confidence: sure

## Files read

src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-getter.ts
src/strategy-state.ts
src/tear.ts
src/trace.ts
src/turn-dom.ts

<!-- done: 8 findings, files read: 13 -->
