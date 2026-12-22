## A child activity filter keeps drawing stale children
- where: src/container-host/wire.ts:210 (wire)
- scenario: Set includeChild to exclude direct children whose activity marks them archived. Read the layout, then patch a visible panel's activity to archive it. The event checks whether the panel's parent is itself a child of the host and the subscription compares container references only. For this leaf panel neither path invalidates the cached layout, so it remains drawn until an unrelated invalidation.
- evidence: read
- severity: medium
- size: line
- cause: activity invalidation checks grandchildren instead of direct filter inputs
- confidence: sure

## An invalid benchmark sample count can produce an empty successful report
- where: src/container-host/preview.bench.ts:30 (preview benchmark sample configuration)
- scenario: Run the benchmark with PREVIEW_BENCH_SAMPLES=0 or a mistyped value such as 3,000. Warmup runs but the timed loop collects nothing, the output file is overwritten with empty runs, and the test succeeds with NaN percentiles. The benchmark should reject the setting before writing results.
- evidence: read
- severity: low
- size: line
- cause: sample count is parsed without validation
- confidence: sure

## A departing pane can leave a measurement behind after its observer is released
- where: src/container-host/wire.ts:81 (removeBinding)
- scenario: Move a content-sized pane while throttling holds its old published parent. The source host captures the observer and its current size. Before publication catches up, a resize on the still-displayed pane updates the measured size through the same observer. When the move publishes, cleanup releases that observer but leaves its last measurement because the size object differs from the captured one. The observer disposer subsequently sees it no longer owns the key. The retained size can be used when the pane returns without a fresh measurement, or accumulate across departures.
- evidence: read
- severity: medium
- size: function
- cause: measurement identity is treated as registration identity during cleanup
- confidence: sure

## A drop trial can reuse landing state after a second host changes the resident set
- where: src/container-host/strategy-calls.ts:461 (land)
- scenario: A destination host filters out one resident and uses a custom land hook that places arrivals after the visible residents. Start a hand-set insert preview and then attach a second host for the destination that includes that resident, keeping the original host and viewport. Change just the preview cursor. The plan and store version still match, and land recorded the original host's viewport and measurements but no filter decisions or participant-set dependency. The preview can reuse the old landing position while the actual move includes the extra resident.
- evidence: read
- severity: medium
- fix: src/store/participants.ts
- size: function
- cause: trial dependencies omit the participants supplying the landing filter
- confidence: likely

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
