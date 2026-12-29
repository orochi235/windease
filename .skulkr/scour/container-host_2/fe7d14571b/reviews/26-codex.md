## Drop trials can reuse an obsolete floating anchor release position
- where: src/container-host/strategy-calls.ts:560 (departureLayout)
- scenario: Preview dragging a tile out of a floating composition while a floating pane is anchored to it. While the drop plan holds, resize the source container or change a content measurement that moves the anchor. Floating's departure hook resolves the pane's detached coordinates from the captured pre-move layout. The cached trial keeps the old coordinates because this path reads the viewport and row measurements without recording trial inputs. The actual move resolves the coordinates with the new geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: untracked departure geometry
- confidence: sure

## Landing hooks can leave a pointer-dependent drop preview stale
- where: src/container-host/strategy-calls.ts:546 (land)
- scenario: A custom landing hook uses its typed pointer input to place an arriving pane at the cursor. Move the cursor within the same insertion slot. The cached trial retains the state written for the first pointer position, while the actual drop calls the hook with the last pointer position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: untracked landing pointer
- confidence: sure

## An old pane's removal can erase its replacement's first measurement
- where: src/container-host/wire.ts:133 (removeBinding)
- scenario: A headless host handles `node.unregistered` by registering and showing a new pane under the same ID and reporting its measured content size. If the replacement measures the same as the old pane, `setNaturalSize` keeps the old size object because of its measurement deadband. The removal's settlement then recognizes that object as the old binding and clears it, so the new pane loses its reported size until a later measurement.
- evidence: read
- severity: low
- fix: src/container-host/inputs.ts
- size: design
- cause: measurement continuity keyed only by ID
- confidence: sure

## A pre-dispatch callback can make a seam use obsolete size limits
- where: src/container-host/strategy-calls.ts:340 (dispatchAffordance)
- scenario: A headless caller uses the public `permits` callback to synchronize a pane's minimum width before accepting a strip seam drag. The callback raises the minimum without changing child order or container config. The host accepts its captured row as fresh and the strip computes size patches from the old limits, so the committed resize differs from dispatching that same delta against the updated row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: freshness check omits child inputs
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
