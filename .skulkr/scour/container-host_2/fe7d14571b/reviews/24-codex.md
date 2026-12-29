## A cached drop can detach a floating window at its old position
- where: src/container-host/strategy-calls.ts:561 (departureLayout)
- scenario: Snap a floating window to a tiled pane's corner with snapToPanes and hover a drop that moves the tiled pane out of its container. Resize the source viewport while the same drop plan holds. Floating's depart hook freezes the window at the tiled pane's corner from the pre-move layout. The cached trial can keep the corner from before the resize because the departure viewport and measurements are read without recording trial inputs. A fresh move uses the resized layout.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: untracked departure layout inputs
- confidence: sure

## A host that cannot draw a pager can send arrivals to an invisible page
- where: src/container-host/wire.ts:24 (participant)
- scenario: Attach two hosts to an assigned pager. The rendering host filters out the sole resident assigned to page 1, so it shows page 0 even though the stored page is 1. The second host has no registry entry for the pager and no filter. Its includes answer still admits the filtered resident when land builds the shared row, so the pager writes page 1 onto an arriving pane. The rendering host now switches to page 1 because the arrival itself makes that page exist. The arrival should join page 0, which was showing before the move.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: landing admission ignores strategy availability
- confidence: sure

## A lock on a pane held at the same size can prevent the entire resize from being canceled
- where: src/container-host/placement.ts:238 (applyPlacements)
- scenario: A strip seam changes two panes and writes a placement to preserve a third pane's rendered extent. Strip marks the third proposal with HOLDS_RENDERED. The third pane was unlocked when written, so its drag-log entry gets hold=false even though its extent never changed. If the app locks that pane before Escape, undoDrag refuses all restoration, including the two panes that actually resized.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: drag log uses resize lock status for rendered holds
- confidence: sure

## An arrange lock skips assigned-page placement on a move it allows
- where: src/container-host/strategy-calls.ts:536 (land)
- scenario: Show page 1 of an assigned pager, set lock.arrange on the pager and leave lock.accept off, then move in a new pane with no placement.page. moveNode allows the arrival, but land skips the pager hook and the pane defaults to page 0. The assigned pager should assign the arrival to the page it shows. That hook only patches the child's placement, which the arrange lock does not guard.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: landing applies the state-write lock before calling a placement hook
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
